-- ═══════════════════════════════════════════════════════════════════════
-- Utopy · 0002 · Atendimento: categorias, solicitações (protocolos), histórico,
-- respostas públicas, notas internas e anexos.
-- Naturezas: service_request | urban_report | school_infrastructure.
-- Ouvidoria e LAI/e-SIC ficam em tabelas próprias (0003).
-- ═══════════════════════════════════════════════════════════════════════

create type public.request_kind as enum ('service_request', 'urban_report', 'school_infrastructure');
create type public.request_status as enum ('draft', 'submitted', 'triage', 'in_progress', 'waiting_citizen', 'resolved', 'closed', 'rejected', 'cancelled');
create type public.location_precision as enum ('none', 'approximate', 'exact');
create type public.request_priority as enum ('unset', 'low', 'normal', 'high', 'urgent');

-- Categorias são cadastradas pela gestão (não há seed de serviços municipais inventados).
create table public.service_categories (
  id uuid primary key default gen_random_uuid(),
  kind public.request_kind not null,
  name text not null check (length(name) between 3 and 100),
  description text check (length(description) <= 500),
  default_department_id uuid references public.departments(id) on delete restrict,
  accepts_attachments boolean not null default true,
  accepts_location boolean not null default true,
  is_active boolean not null default false,  -- só aparece ao cidadão após ativação explícita
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, name)
);

create sequence public.service_request_seq;

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  protocol_number text unique,                 -- gerado apenas na submissão efetiva
  kind public.request_kind not null,
  category_id uuid not null references public.service_categories(id) on delete restrict,
  citizen_id uuid not null references public.profiles(id) on delete restrict,
  department_id uuid references public.departments(id) on delete restrict,
  school_id uuid references public.schools(id) on delete restrict,
  assigned_to uuid references public.staff_members(user_id) on delete set null,
  status public.request_status not null default 'draft',
  priority public.request_priority not null default 'unset',
  title text not null check (length(title) between 5 and 120),
  description text not null check (length(description) between 20 and 4000),
  location_precision public.location_precision not null default 'none',
  location_text text check (length(location_text) <= 200),
  latitude numeric(9,6),
  longitude numeric(9,6),
  public_visibility boolean not null default false,   -- cidadão escolhe se o problema pode aparecer publicamente (sem dados pessoais)
  submitted_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null)),
  check (location_precision <> 'none' or (latitude is null and location_text is null)),
  check (status = 'draft' or protocol_number is not null),
  check (kind <> 'school_infrastructure' or school_id is not null)
);
create index on public.service_requests (citizen_id, created_at desc);
create index on public.service_requests (department_id, status);
create index on public.service_requests (assigned_to) where assigned_to is not null;
create index on public.service_requests (status, submitted_at desc);

create table public.service_request_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  actor_id uuid,
  event_type text not null check (event_type in ('created', 'submitted', 'status_changed', 'assigned', 'forwarded', 'priority_changed', 'public_response', 'citizen_complement', 'attachment_added')),
  from_status public.request_status,
  to_status public.request_status,
  reason text,
  visible_to_citizen boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on public.service_request_events (request_id, created_at);

create table public.service_request_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  author_id uuid not null references auth.users(id),
  author_role text not null check (author_role in ('citizen', 'staff')),
  body text not null check (length(body) between 2 and 4000),
  created_at timestamptz not null default now()
);
create index on public.service_request_messages (request_id, created_at);

-- Anotações internas: tabela SEPARADA para que nenhuma consulta do cidadão as alcance por engano.
create table public.service_request_internal_notes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  author_id uuid not null references auth.users(id),
  body text not null check (length(body) between 2 and 4000),
  created_at timestamptz not null default now()
);
create index on public.service_request_internal_notes (request_id, created_at);

create table public.service_request_attachments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id),
  storage_path text not null unique,          -- bucket privado request-attachments
  original_name text not null check (length(original_name) <= 200),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  internal_only boolean not null default false,
  removed_at timestamptz,
  removed_by uuid,
  created_at timestamptz not null default now()
);
create index on public.service_request_attachments (request_id);

create trigger trg_service_categories_touch before update on public.service_categories for each row execute function public.touch_updated_at();
create trigger trg_service_requests_touch before update on public.service_requests for each row execute function public.touch_updated_at();

-- ═══ Regras de estado ══════════════════════════════════════════════════

create or replace function public.request_transition_allowed(p_from public.request_status, p_to public.request_status, p_actor text)
returns boolean language sql immutable as $$
  select case
    when p_from = 'draft'           and p_to = 'submitted'       then p_actor = 'citizen'
    when p_from = 'draft'           and p_to = 'cancelled'       then p_actor = 'citizen'
    when p_from = 'submitted'       and p_to = 'triage'          then p_actor = 'staff'
    when p_from = 'submitted'       and p_to = 'rejected'        then p_actor = 'staff'
    when p_from = 'submitted'       and p_to = 'cancelled'       then p_actor = 'citizen'
    when p_from = 'triage'          and p_to in ('in_progress', 'waiting_citizen', 'rejected') then p_actor = 'staff'
    when p_from = 'in_progress'     and p_to in ('waiting_citizen', 'resolved') then p_actor = 'staff'
    when p_from = 'waiting_citizen' and p_to = 'in_progress'     then p_actor in ('citizen', 'staff')
    when p_from = 'waiting_citizen' and p_to = 'cancelled'       then p_actor = 'citizen'
    when p_from = 'resolved'        and p_to = 'closed'          then p_actor in ('citizen', 'staff')
    when p_from = 'resolved'        and p_to = 'in_progress'     then p_actor = 'staff'
    else false
  end;
$$;

-- Ao criar: herda o departamento da categoria; nasce como rascunho; ignora campos internos enviados pelo cliente.
create or replace function public.prepare_service_request()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cat public.service_categories;
begin
  select * into cat from public.service_categories where id = new.category_id;
  if not found or not cat.is_active then raise exception 'categoria indisponível'; end if;
  if cat.kind <> new.kind then raise exception 'categoria incompatível com o tipo de solicitação'; end if;
  if not cat.accepts_location then
    new.location_precision := 'none'; new.latitude := null; new.longitude := null; new.location_text := null;
  end if;
  new.status := 'draft';
  new.protocol_number := null;
  new.assigned_to := null;
  new.priority := 'unset';
  new.submitted_at := null;
  new.closed_at := null;
  new.department_id := coalesce(
    (select s.department_id from public.schools s where s.id = new.school_id),
    cat.default_department_id
  );
  return new;
end; $$;
create trigger trg_service_requests_prepare before insert on public.service_requests
  for each row execute function public.prepare_service_request();

create or replace function public.log_service_request_created()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.service_request_events (request_id, actor_id, event_type, to_status, visible_to_citizen)
  values (new.id, auth.uid(), 'created', 'draft', true);
  return new;
end; $$;
create trigger trg_service_requests_created after insert on public.service_requests
  for each row execute function public.log_service_request_created();

-- Edições diretas por UPDATE só para o autor, só em rascunho, só nos campos de conteúdo.
-- Mudanças de estado, atribuição e prioridade passam pelas RPCs abaixo (que registram histórico).
-- Este trigger roda como INVOKER: dentro das RPCs security definer, current_user é o dono
-- das funções (escrita confiável); via API, current_user é 'authenticated' (escrita controlada).
create or replace function public.guard_service_request_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if old.status <> 'draft' or old.citizen_id <> auth.uid() then
    raise exception 'alteração permitida apenas pelas operações de atendimento' using errcode = '42501';
  end if;
  if (new.status, new.protocol_number, new.assigned_to, new.priority, new.department_id, new.citizen_id, new.kind)
     is distinct from (old.status, old.protocol_number, old.assigned_to, old.priority, old.department_id, old.citizen_id, old.kind) then
    raise exception 'campos controlados pelo sistema não podem ser alterados' using errcode = '42501';
  end if;
  return new;
end; $$;
create trigger trg_service_requests_guard before update on public.service_requests
  for each row execute function public.guard_service_request_update();

-- Submissão efetiva: gera número de protocolo somente aqui.
create or replace function public.submit_service_request(p_request uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; v_number text;
begin
  if not public.is_active_citizen() then raise exception 'conta sem acesso ativo' using errcode = '42501'; end if;
  select * into r from public.service_requests where id = p_request for update;
  if not found or r.citizen_id <> auth.uid() then raise exception 'solicitação inexistente' using errcode = '42501'; end if;
  if r.status <> 'draft' then raise exception 'solicitação já enviada'; end if;
  v_number := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY') || '-' || lpad(nextval('public.service_request_seq')::text, 6, '0');
  update public.service_requests set status = 'submitted', protocol_number = v_number, submitted_at = now() where id = p_request;
  insert into public.service_request_events (request_id, actor_id, event_type, from_status, to_status)
  values (p_request, auth.uid(), 'submitted', 'draft', 'submitted');
  return v_number;
end; $$;

create or replace function public.transition_service_request(p_request uuid, p_to public.request_status, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; v_actor text;
begin
  select * into r from public.service_requests where id = p_request for update;
  if not found then raise exception 'solicitação inexistente' using errcode = '42501'; end if;

  if r.citizen_id = auth.uid() and public.is_active_citizen() and public.request_transition_allowed(r.status, p_to, 'citizen') then
    v_actor := 'citizen';
  elsif public.has_permission('requests.change_status', r.department_id, r.school_id)
        and public.request_transition_allowed(r.status, p_to, 'staff') then
    v_actor := 'staff';
  else
    raise exception 'transição não permitida' using errcode = '42501';
  end if;
  if p_to in ('rejected', 'cancelled', 'waiting_citizen') and coalesce(length(trim(p_reason)), 0) < 5 then
    raise exception 'informe a justificativa';
  end if;

  update public.service_requests
     set status = p_to,
         closed_at = case when p_to in ('closed', 'rejected', 'cancelled') then now() else null end
   where id = p_request;

  insert into public.service_request_events (request_id, actor_id, event_type, from_status, to_status, reason)
  values (p_request, auth.uid(), 'status_changed', r.status, p_to, p_reason);
  if v_actor = 'staff' then
    perform public.write_audit('request.status_changed', 'service_request', p_request::text, jsonb_build_object('reason', p_reason),
      jsonb_build_object('status', r.status), jsonb_build_object('status', p_to), r.department_id);
  end if;
end; $$;

-- Atribuição/encaminhamento: precisa de requests.assign na origem; destino precisa existir e estar ativo.
create or replace function public.assign_service_request(p_request uuid, p_department uuid, p_assignee uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.service_requests;
begin
  select * into r from public.service_requests where id = p_request for update;
  if not found or not public.has_permission('requests.assign', r.department_id, r.school_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if r.status in ('draft', 'closed', 'rejected', 'cancelled') then raise exception 'solicitação não pode ser atribuída neste estado'; end if;
  if p_department is not null and not exists (select 1 from public.departments where id = p_department and is_active) then
    raise exception 'departamento inválido';
  end if;
  if p_assignee is not null and not exists (
    select 1 from public.staff_role_assignments a join public.staff_members s on s.user_id = a.user_id
    where a.user_id = p_assignee and s.status = 'active' and a.revoked_at is null
      and (a.department_id = coalesce(p_department, r.department_id) or (a.department_id is null and a.school_id is null))
  ) then
    raise exception 'responsável sem vínculo com o departamento';
  end if;
  if coalesce(length(trim(p_reason)), 0) < 5 then raise exception 'informe a justificativa'; end if;

  update public.service_requests
     set department_id = coalesce(p_department, department_id), assigned_to = p_assignee
   where id = p_request;

  insert into public.service_request_events (request_id, actor_id, event_type, reason, visible_to_citizen, metadata)
  values (p_request, auth.uid(), case when p_department is distinct from r.department_id then 'forwarded' else 'assigned' end,
          p_reason, false, jsonb_build_object('department_id', p_department, 'assignee', p_assignee));
  perform public.write_audit('request.assigned', 'service_request', p_request::text,
    jsonb_build_object('reason', p_reason),
    jsonb_build_object('department_id', r.department_id, 'assignee', r.assigned_to),
    jsonb_build_object('department_id', coalesce(p_department, r.department_id), 'assignee', p_assignee), r.department_id);
end; $$;

create or replace function public.set_service_request_priority(p_request uuid, p_priority public.request_priority, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.service_requests;
begin
  select * into r from public.service_requests where id = p_request for update;
  if not found or not public.has_permission('requests.triage', r.department_id, r.school_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if coalesce(length(trim(p_reason)), 0) < 5 then raise exception 'informe a justificativa'; end if;
  update public.service_requests set priority = p_priority where id = p_request;
  insert into public.service_request_events (request_id, actor_id, event_type, reason, visible_to_citizen, metadata)
  values (p_request, auth.uid(), 'priority_changed', p_reason, false, jsonb_build_object('from', r.priority, 'to', p_priority));
end; $$;

revoke all on function public.submit_service_request(uuid) from public, anon;
revoke all on function public.transition_service_request(uuid, public.request_status, text) from public, anon;
revoke all on function public.assign_service_request(uuid, uuid, uuid, text) from public, anon;
revoke all on function public.set_service_request_priority(uuid, public.request_priority, text) from public, anon;
grant execute on function public.submit_service_request(uuid) to authenticated;
grant execute on function public.transition_service_request(uuid, public.request_status, text) to authenticated;
grant execute on function public.assign_service_request(uuid, uuid, uuid, text) to authenticated;
grant execute on function public.set_service_request_priority(uuid, public.request_priority, text) to authenticated;

-- Evento ao registrar mensagem pública da equipe ou complemento do cidadão.
create or replace function public.on_request_message()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.service_request_events (request_id, actor_id, event_type, visible_to_citizen)
  values (new.request_id, new.author_id, case when new.author_role = 'staff' then 'public_response' else 'citizen_complement' end, true);
  return new;
end; $$;
create trigger trg_request_message_event after insert on public.service_request_messages
  for each row execute function public.on_request_message();

-- ═══ RLS ═══════════════════════════════════════════════════════════════
alter table public.service_categories enable row level security;
alter table public.service_requests enable row level security;
alter table public.service_request_events enable row level security;
alter table public.service_request_messages enable row level security;
alter table public.service_request_internal_notes enable row level security;
alter table public.service_request_attachments enable row level security;

create policy categories_read on public.service_categories for select to anon, authenticated
  using (is_active or public.has_any_permission('settings.manage'));
create policy categories_write on public.service_categories for all to authenticated
  using (public.has_global_permission('settings.manage')) with check (public.has_global_permission('settings.manage'));

create policy requests_read on public.service_requests for select to authenticated
  using (citizen_id = auth.uid() or public.has_permission('requests.read', department_id, school_id));
-- Cidadão ativo cria rascunho em seu nome. O trigger força estado/protocolo/departamento.
create policy requests_insert on public.service_requests for insert to authenticated
  with check (citizen_id = auth.uid() and public.is_active_citizen());
create policy requests_update_draft on public.service_requests for update to authenticated
  using (citizen_id = auth.uid() and status = 'draft') with check (citizen_id = auth.uid());
create policy requests_delete_draft on public.service_requests for delete to authenticated
  using (citizen_id = auth.uid() and status = 'draft');

-- Histórico: cidadão vê só eventos marcados como visíveis; equipe vê tudo do seu escopo.
create policy request_events_read on public.service_request_events for select to authenticated
  using (exists (
    select 1 from public.service_requests r where r.id = request_id
      and ((r.citizen_id = auth.uid() and visible_to_citizen) or public.has_permission('requests.read', r.department_id, r.school_id))
  ));

create policy request_messages_read on public.service_request_messages for select to authenticated
  using (exists (
    select 1 from public.service_requests r where r.id = request_id
      and (r.citizen_id = auth.uid() or public.has_permission('requests.read', r.department_id, r.school_id))
  ));
create policy request_messages_insert on public.service_request_messages for insert to authenticated
  with check (author_id = auth.uid() and exists (
    select 1 from public.service_requests r where r.id = request_id and r.status not in ('draft', 'closed', 'rejected', 'cancelled')
      and (
        (author_role = 'citizen' and r.citizen_id = auth.uid() and public.is_active_citizen())
        or (author_role = 'staff' and public.has_permission('requests.respond', r.department_id, r.school_id))
      )
  ));

-- Notas internas: NENHUMA política para o cidadão.
create policy internal_notes_read on public.service_request_internal_notes for select to authenticated
  using (exists (select 1 from public.service_requests r where r.id = request_id
    and public.has_permission('requests.internal_notes', r.department_id, r.school_id)));
create policy internal_notes_insert on public.service_request_internal_notes for insert to authenticated
  with check (author_id = auth.uid() and exists (select 1 from public.service_requests r where r.id = request_id
    and public.has_permission('requests.internal_notes', r.department_id, r.school_id)));

create policy attachments_read on public.service_request_attachments for select to authenticated
  using (removed_at is null and exists (
    select 1 from public.service_requests r where r.id = request_id
      and ((r.citizen_id = auth.uid() and not internal_only) or public.has_permission('requests.read', r.department_id, r.school_id))
  ));
create policy attachments_insert on public.service_request_attachments for insert to authenticated
  with check (uploaded_by = auth.uid() and exists (
    select 1 from public.service_requests r where r.id = request_id
      and ((r.citizen_id = auth.uid() and not internal_only and r.status in ('draft', 'waiting_citizen', 'submitted'))
           or public.has_permission('requests.respond', r.department_id, r.school_id))
  ));
