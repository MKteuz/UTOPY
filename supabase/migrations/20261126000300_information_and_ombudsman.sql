-- ═══════════════════════════════════════════════════════════════════════
-- Utopy · 0003 · LAI/e-SIC e Ouvidoria — processos separados do atendimento.
-- Prazos, instâncias e etapas legais NÃO são definidos aqui: ficam em campos
-- configuráveis, a serem validados pelo município (docs/pending-decisions.md).
-- ═══════════════════════════════════════════════════════════════════════

create type public.information_request_status as enum ('submitted', 'in_analysis', 'answered', 'partially_answered', 'denied', 'closed');
create type public.ombudsman_kind as enum ('complaint', 'report', 'suggestion', 'praise', 'request');
create type public.ombudsman_status as enum ('submitted', 'in_analysis', 'forwarded', 'answered', 'closed');

create sequence public.information_request_seq;
create sequence public.ombudsman_seq;

create table public.information_requests (
  id uuid primary key default gen_random_uuid(),
  protocol_number text not null unique,
  requester_id uuid not null references public.profiles(id) on delete restrict,
  department_id uuid references public.departments(id) on delete restrict,
  subject text not null check (length(subject) between 5 and 160),
  description text not null check (length(description) between 20 and 5000),
  preferred_format text not null default 'digital' check (preferred_format in ('digital', 'in_person')),
  status public.information_request_status not null default 'submitted',
  due_at timestamptz,               -- preenchido somente por regra configurada e validada
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.information_requests (requester_id, created_at desc);
create index on public.information_requests (status, created_at desc);

create table public.information_request_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.information_requests(id) on delete cascade,
  actor_id uuid,
  event_type text not null check (event_type in ('submitted', 'status_changed', 'answer', 'forwarded', 'note')),
  from_status public.information_request_status,
  to_status public.information_request_status,
  body text check (length(body) <= 8000),
  visible_to_requester boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.information_request_events (request_id, created_at);

create table public.ombudsman_reports (
  id uuid primary key default gen_random_uuid(),
  protocol_number text not null unique,
  reporter_id uuid references public.profiles(id) on delete set null,
  identity_restricted boolean not null default true,   -- identidade visível só à ouvidoria
  kind public.ombudsman_kind not null,
  subject text not null check (length(subject) between 5 and 160),
  description text not null check (length(description) between 20 and 6000),
  status public.ombudsman_status not null default 'submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ombudsman_events (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.ombudsman_reports(id) on delete cascade,
  actor_id uuid,
  event_type text not null check (event_type in ('submitted', 'status_changed', 'answer', 'internal_note')),
  to_status public.ombudsman_status,
  body text check (length(body) <= 8000),
  visible_to_reporter boolean not null default false,
  created_at timestamptz not null default now()
);

create trigger trg_information_requests_touch before update on public.information_requests for each row execute function public.touch_updated_at();
create trigger trg_ombudsman_touch before update on public.ombudsman_reports for each row execute function public.touch_updated_at();

-- Registro efetivo com número gerado pelo banco.
create or replace function public.create_information_request(p_subject text, p_description text, p_format text default 'digital')
returns table (id uuid, protocol_number text) language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_number text;
begin
  if not public.is_active_citizen() then raise exception 'conta sem acesso ativo' using errcode = '42501'; end if;
  v_number := 'LAI-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYY') || '-' || lpad(nextval('public.information_request_seq')::text, 5, '0');
  insert into public.information_requests (protocol_number, requester_id, subject, description, preferred_format)
  values (v_number, auth.uid(), p_subject, p_description, p_format) returning information_requests.id into v_id;
  insert into public.information_request_events (request_id, actor_id, event_type, to_status) values (v_id, auth.uid(), 'submitted', 'submitted');
  return query select v_id, v_number;
end; $$;

create or replace function public.respond_information_request(p_request uuid, p_status public.information_request_status, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.information_requests;
begin
  select * into r from public.information_requests where information_requests.id = p_request for update;
  if not found or not (public.has_global_permission('information_requests.handle')
                       or public.has_permission('information_requests.handle', r.department_id)) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if r.status = 'closed' then raise exception 'pedido encerrado'; end if;
  if p_status in ('answered', 'partially_answered', 'denied') and coalesce(length(trim(p_body)), 0) < 10 then
    raise exception 'a resposta precisa de conteúdo';
  end if;
  update public.information_requests set status = p_status,
    answered_at = case when p_status in ('answered', 'partially_answered', 'denied') then now() else answered_at end
  where information_requests.id = p_request;
  insert into public.information_request_events (request_id, actor_id, event_type, from_status, to_status, body)
  values (p_request, auth.uid(), case when p_body is null then 'status_changed' else 'answer' end, r.status, p_status, p_body);
  perform public.write_audit('information_request.updated', 'information_request', p_request::text, '{}'::jsonb,
    jsonb_build_object('status', r.status), jsonb_build_object('status', p_status), r.department_id);
end; $$;

create or replace function public.create_ombudsman_report(p_kind public.ombudsman_kind, p_subject text, p_description text)
returns table (id uuid, protocol_number text) language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_number text;
begin
  if not public.is_active_citizen() then raise exception 'conta sem acesso ativo' using errcode = '42501'; end if;
  v_number := 'OUV-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYY') || '-' || lpad(nextval('public.ombudsman_seq')::text, 5, '0');
  insert into public.ombudsman_reports (protocol_number, reporter_id, kind, subject, description)
  values (v_number, auth.uid(), p_kind, p_subject, p_description) returning ombudsman_reports.id into v_id;
  insert into public.ombudsman_events (report_id, actor_id, event_type, to_status, visible_to_reporter)
  values (v_id, auth.uid(), 'submitted', 'submitted', true);
  return query select v_id, v_number;
end; $$;

revoke all on function public.create_information_request(text, text, text) from public, anon;
revoke all on function public.respond_information_request(uuid, public.information_request_status, text) from public, anon;
revoke all on function public.create_ombudsman_report(public.ombudsman_kind, text, text) from public, anon;
grant execute on function public.create_information_request(text, text, text) to authenticated;
grant execute on function public.respond_information_request(uuid, public.information_request_status, text) to authenticated;
grant execute on function public.create_ombudsman_report(public.ombudsman_kind, text, text) to authenticated;

alter table public.information_requests enable row level security;
alter table public.information_request_events enable row level security;
alter table public.ombudsman_reports enable row level security;
alter table public.ombudsman_events enable row level security;

-- LAI: solicitante vê o próprio; equipe com information_requests.read vê (global ou do departamento).
create policy ir_read on public.information_requests for select to authenticated
  using (requester_id = auth.uid() or public.has_global_permission('information_requests.read')
         or public.has_permission('information_requests.read', department_id));
create policy ir_events_read on public.information_request_events for select to authenticated
  using (exists (select 1 from public.information_requests r where r.id = request_id and (
    (r.requester_id = auth.uid() and visible_to_requester)
    or public.has_global_permission('information_requests.read')
    or public.has_permission('information_requests.read', r.department_id))));
-- Inserções somente via RPC (sem políticas de INSERT/UPDATE diretas).

-- Ouvidoria: acesso restrito ao papel de ouvidoria; o autor vê o próprio registro e eventos liberados.
create policy ouv_read on public.ombudsman_reports for select to authenticated
  using (reporter_id = auth.uid() or public.has_global_permission('ombudsman.read'));
create policy ouv_events_read on public.ombudsman_events for select to authenticated
  using (exists (select 1 from public.ombudsman_reports o where o.id = report_id and (
    (o.reporter_id = auth.uid() and visible_to_reporter) or public.has_global_permission('ombudsman.read'))));
create policy ouv_events_insert on public.ombudsman_events for insert to authenticated
  with check (actor_id = auth.uid() and public.has_global_permission('ombudsman.handle'));
create policy ouv_update on public.ombudsman_reports for update to authenticated
  using (public.has_global_permission('ombudsman.handle')) with check (public.has_global_permission('ombudsman.handle'));
