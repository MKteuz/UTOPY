-- ═══════════════════════════════════════════════════════════════════════
-- Utopy · 0004 · Agendamento de serviços municipais
-- Nada é pré-cadastrado: serviços, unidades e horários só existem após
-- configuração por servidor autorizado. Dupla reserva é impedida no banco.
-- ═══════════════════════════════════════════════════════════════════════

create type public.appointment_status as enum ('booked', 'cancelled_by_citizen', 'cancelled_by_staff', 'attended', 'no_show');

create table public.service_units (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete restrict,
  name text not null check (length(name) between 3 and 160),
  address text,
  public_phone text,
  opening_hours_text text,           -- texto verificado; sem horários inventados
  source_reference text not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.schedulable_services (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete restrict,
  name text not null check (length(name) between 3 and 120),
  description text,
  requirements text,                  -- documentos/condições confirmados
  cancellation_min_hours integer check (cancellation_min_hours between 0 and 720), -- null = regra ainda não definida
  booking_window_days integer check (booking_window_days between 1 and 180),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (department_id, name)
);

create table public.appointment_slots (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.schedulable_services(id) on delete cascade,
  unit_id uuid not null references public.service_units(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity smallint not null default 1 check (capacity between 1 and 50),
  is_open boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (service_id, unit_id, starts_at)
);
create index on public.appointment_slots (service_id, starts_at) where is_open;

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.appointment_slots(id) on delete restrict,
  citizen_id uuid not null references public.profiles(id) on delete restrict,
  status public.appointment_status not null default 'booked',
  seat smallint not null check (seat >= 1),
  rescheduled_from uuid references public.appointments(id),
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Uma vaga (seat) por horário só pode ter UMA reserva ativa — garante ausência de dupla reserva.
create unique index appointments_one_active_per_seat on public.appointments (slot_id, seat) where status = 'booked';
-- Um cidadão não reserva o mesmo horário duas vezes.
create unique index appointments_one_per_citizen_slot on public.appointments (slot_id, citizen_id) where status = 'booked';
create index on public.appointments (citizen_id, created_at desc);

create trigger trg_service_units_touch before update on public.service_units for each row execute function public.touch_updated_at();
create trigger trg_schedulable_touch before update on public.schedulable_services for each row execute function public.touch_updated_at();
create trigger trg_appointments_touch before update on public.appointments for each row execute function public.touch_updated_at();

create or replace function public.book_appointment(p_slot uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare s public.appointment_slots; svc public.schedulable_services; v_seat smallint; v_id uuid;
begin
  if not public.is_active_citizen() then raise exception 'conta sem acesso ativo' using errcode = '42501'; end if;
  select * into s from public.appointment_slots where id = p_slot for update;   -- serializa reservas do mesmo horário
  if not found or not s.is_open or s.starts_at <= now() then raise exception 'horário indisponível'; end if;
  select * into svc from public.schedulable_services where id = s.service_id;
  if not svc.is_active then raise exception 'serviço indisponível'; end if;
  if svc.booking_window_days is not null and s.starts_at > now() + make_interval(days => svc.booking_window_days) then
    raise exception 'horário fora da janela de agendamento';
  end if;
  select min(g) into v_seat from generate_series(1, s.capacity) g
   where not exists (select 1 from public.appointments a where a.slot_id = p_slot and a.seat = g and a.status = 'booked');
  if v_seat is null then raise exception 'horário esgotado'; end if;
  insert into public.appointments (slot_id, citizen_id, seat) values (p_slot, auth.uid(), v_seat) returning id into v_id;
  return v_id;
end; $$;

create or replace function public.cancel_appointment(p_appointment uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.appointments; s public.appointment_slots; svc public.schedulable_services;
begin
  select * into a from public.appointments where id = p_appointment for update;
  if not found or a.status <> 'booked' then raise exception 'agendamento não pode ser cancelado'; end if;
  select * into s from public.appointment_slots where id = a.slot_id;
  select * into svc from public.schedulable_services where id = s.service_id;
  if a.citizen_id = auth.uid() then
    if svc.cancellation_min_hours is not null and s.starts_at - now() < make_interval(hours => svc.cancellation_min_hours) then
      raise exception 'prazo de cancelamento encerrado';
    end if;
    update public.appointments set status = 'cancelled_by_citizen', cancel_reason = p_reason where id = p_appointment;
  elsif public.has_permission('appointments.manage', svc.department_id) then
    if coalesce(length(trim(p_reason)), 0) < 5 then raise exception 'informe a justificativa'; end if;
    update public.appointments set status = 'cancelled_by_staff', cancel_reason = p_reason where id = p_appointment;
    perform public.write_audit('appointment.cancelled', 'appointment', p_appointment::text, jsonb_build_object('reason', p_reason), null, null, svc.department_id);
  else
    raise exception 'sem permissão' using errcode = '42501';
  end if;
end; $$;

-- Reagendar = cancelar + reservar na mesma transação (atômico).
create or replace function public.reschedule_appointment(p_appointment uuid, p_new_slot uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_new uuid; a public.appointments;
begin
  select * into a from public.appointments where id = p_appointment;
  if not found or a.citizen_id <> auth.uid() then raise exception 'sem permissão' using errcode = '42501'; end if;
  perform public.cancel_appointment(p_appointment, 'Reagendado pelo cidadão');
  v_new := public.book_appointment(p_new_slot);
  update public.appointments set rescheduled_from = p_appointment where id = v_new;
  return v_new;
end; $$;

revoke all on function public.book_appointment(uuid) from public, anon;
revoke all on function public.cancel_appointment(uuid, text) from public, anon;
revoke all on function public.reschedule_appointment(uuid, uuid) from public, anon;
grant execute on function public.book_appointment(uuid) to authenticated;
grant execute on function public.cancel_appointment(uuid, text) to authenticated;
grant execute on function public.reschedule_appointment(uuid, uuid) to authenticated;

alter table public.service_units enable row level security;
alter table public.schedulable_services enable row level security;
alter table public.appointment_slots enable row level security;
alter table public.appointments enable row level security;

create policy units_read on public.service_units for select to anon, authenticated
  using (is_public or public.has_permission('appointments.manage', department_id));
create policy units_write on public.service_units for all to authenticated
  using (public.has_permission('appointments.manage', department_id)) with check (public.has_permission('appointments.manage', department_id));

create policy services_read on public.schedulable_services for select to anon, authenticated
  using (is_active or public.has_permission('appointments.manage', department_id));
create policy services_write on public.schedulable_services for all to authenticated
  using (public.has_permission('appointments.manage', department_id)) with check (public.has_permission('appointments.manage', department_id));

create policy slots_read on public.appointment_slots for select to authenticated
  using (exists (select 1 from public.schedulable_services v where v.id = service_id
    and ((v.is_active and is_open) or public.has_permission('appointments.manage', v.department_id))));
create policy slots_write on public.appointment_slots for all to authenticated
  using (exists (select 1 from public.schedulable_services v where v.id = service_id and public.has_permission('appointments.manage', v.department_id)))
  with check (exists (select 1 from public.schedulable_services v where v.id = service_id and public.has_permission('appointments.manage', v.department_id)));

create policy appointments_read on public.appointments for select to authenticated
  using (citizen_id = auth.uid() or exists (
    select 1 from public.appointment_slots s join public.schedulable_services v on v.id = s.service_id
    where s.id = slot_id and public.has_permission('appointments.manage', v.department_id)));
-- Escritas somente via RPC.
