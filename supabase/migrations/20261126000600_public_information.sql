-- ═══════════════════════════════════════════════════════════════════════
-- Utopy · 0006 · Informação pública e comunicação: fontes, avisos, obras,
-- documentos, educação, saúde/transporte (informativo) e notificações.
-- Todo conteúdo público tem fonte, responsável e fluxo de publicação.
-- ═══════════════════════════════════════════════════════════════════════

-- ── Fontes de dados (estratégia mixed: API autorizada ou atualização manual) ──
create table public.data_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  institution text not null,
  method text not null check (method in ('manual', 'api', 'file_import')),
  endpoint_reference text,             -- nunca credenciais; só referência documental
  authorization_reference text,
  status text not null default 'not_integrated' check (status in ('not_integrated', 'active', 'paused', 'failing')),
  update_frequency text,
  last_success_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.data_sync_runs (
  id bigint generated always as identity primary key,
  source_id uuid not null references public.data_sources(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  outcome text check (outcome in ('success', 'partial', 'failure')),
  records_processed integer,
  error_summary text
);

-- ── Avisos / comunicados (rascunho → revisão → aprovado → publicado) ──
create table public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 5 and 160),
  summary text check (length(summary) <= 300),
  body text not null check (length(body) >= 20),
  audience text not null default 'public' check (audience in ('public', 'citizens', 'school_community')),
  topic text not null default 'general' check (topic in ('general', 'education', 'health', 'transport', 'works', 'services')),
  department_id uuid references public.departments(id),
  school_id uuid references public.schools(id),
  status public.publication_status not null default 'draft',
  source_reference text,
  author_id uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  published_at timestamptz,
  scheduled_for timestamptz,
  corrected_at timestamptz,
  correction_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or (approved_by is not null and published_at is not null)),
  check (approved_by is null or approved_by <> author_id)    -- quatro olhos: autor não aprova o próprio texto
);
create index on public.notices (status, published_at desc);

-- ── Obras ──
create table public.works (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 5 and 160),
  description text not null,
  department_id uuid not null references public.departments(id),
  status text not null default 'planned' check (status in ('planned', 'bidding', 'in_progress', 'paused', 'completed', 'cancelled')),
  location_text text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  location_precision public.location_precision not null default 'none',
  budget_reference text,              -- texto com fonte (ex.: contrato nº), sem valores inventados
  progress_percent smallint check (progress_percent between 0 and 100),
  progress_criteria text,             -- obrigatório quando há percentual
  progress_source text,
  started_on date,
  expected_end_on date,
  publication_status public.publication_status not null default 'draft',
  source_reference text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (progress_percent is null or (progress_criteria is not null and progress_source is not null)),
  check ((latitude is null) = (longitude is null))
);
alter table public.proposals add constraint proposals_linked_work_fk foreign key (linked_work_id) references public.works(id) on delete set null;

create table public.work_updates (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  title text not null,
  body text not null,
  occurred_on date not null,
  source_reference text not null,
  publication_status public.publication_status not null default 'draft',
  author_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

-- ── Documentos ──
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 3 and 200),
  doc_type text not null check (doc_type in ('report', 'budget', 'contract', 'law', 'minutes', 'notice', 'other')),
  origin text not null,                 -- órgão/fonte emissora
  reference_date date,
  department_id uuid references public.departments(id),
  visibility text not null default 'internal' check (visibility in ('public', 'internal', 'restricted')),
  publication_status public.publication_status not null default 'draft',
  storage_bucket text check (storage_bucket in ('public-documents', 'internal-documents')),
  storage_path text,
  external_url text check (external_url is null or external_url ~ '^https://'),
  mime_type text,
  size_bytes integer,
  replaced_by uuid references public.documents(id),
  responsible_id uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (storage_path is not null or external_url is not null),
  check (visibility = 'public' or storage_bucket is distinct from 'public-documents')
);

-- ── Educação (informação pública; nenhum dado individual de estudante) ──
create table public.school_calendar_events (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id),
  school_id uuid references public.schools(id),        -- null = rede municipal
  title text not null,
  kind text not null check (kind in ('school_day', 'holiday', 'recess', 'enrollment', 'meeting', 'event', 'other')),
  starts_on date not null,
  ends_on date not null,
  notes text,
  publication_status public.publication_status not null default 'draft',
  source_reference text not null,
  author_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);

create table public.education_posts (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id),
  school_id uuid references public.schools(id),
  kind text not null check (kind in ('enrollment_guidance', 'project', 'activity', 'school_transport', 'school_meals', 'infrastructure')),
  title text not null,
  body text not null,
  publication_status public.publication_status not null default 'draft',
  source_reference text not null,
  author_id uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Saúde e transporte: informação pública verificada (sem dados clínicos) ──
create table public.public_info_entries (
  id uuid primary key default gen_random_uuid(),
  domain text not null check (domain in ('health', 'transport', 'services')),
  title text not null,
  body text not null,
  unit_id uuid references public.service_units(id),
  department_id uuid not null references public.departments(id),
  publication_status public.publication_status not null default 'draft',
  source_reference text not null,
  verified_at timestamptz,
  author_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Notificações ──
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('request', 'information_request', 'appointment', 'work', 'poll', 'notice', 'account')),
  title text not null,
  body text,
  link_path text check (link_path is null or link_path ~ '^/[a-z0-9/_\-]*$'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

create table public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_requests boolean not null default true,
  email_appointments boolean not null default true,
  email_notices boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger trg_notices_touch before update on public.notices for each row execute function public.touch_updated_at();
create trigger trg_works_touch before update on public.works for each row execute function public.touch_updated_at();
create trigger trg_documents_touch before update on public.documents for each row execute function public.touch_updated_at();
create trigger trg_education_posts_touch before update on public.education_posts for each row execute function public.touch_updated_at();
create trigger trg_public_info_touch before update on public.public_info_entries for each row execute function public.touch_updated_at();

-- Notifica o cidadão quando há mudança visível na solicitação dele.
create or replace function public.notify_request_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.service_requests;
begin
  if not new.visible_to_citizen or new.event_type not in ('status_changed', 'public_response') then return null; end if;
  select * into r from public.service_requests where id = new.request_id;
  if r.citizen_id = new.actor_id then return null; end if;
  insert into public.notifications (user_id, kind, title, link_path)
  values (r.citizen_id, 'request',
          case when new.event_type = 'public_response' then 'Nova resposta no protocolo ' || r.protocol_number
               else 'Protocolo ' || r.protocol_number || ' atualizado' end,
          '/cidadao/protocolos/' || r.id::text);
  return null;
end; $$;
create trigger trg_notify_request_event after insert on public.service_request_events for each row execute function public.notify_request_event();

-- Fluxo editorial de avisos: aprovação por outra pessoa com notices.approve.
create or replace function public.review_notice(p_notice uuid, p_decision text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare n public.notices;
begin
  select * into n from public.notices where id = p_notice for update;
  if not found then raise exception 'aviso inexistente'; end if;
  if p_decision = 'submit' then
    if n.author_id <> auth.uid() or n.status <> 'draft' then raise exception 'operação inválida' using errcode = '42501'; end if;
    update public.notices set status = 'in_review' where id = p_notice;
  elsif p_decision in ('approve', 'publish', 'return', 'archive') then
    if not (public.has_global_permission('notices.approve') or public.has_permission('notices.approve', n.department_id)) then
      raise exception 'sem permissão' using errcode = '42501';
    end if;
    if p_decision in ('approve', 'publish') and n.author_id = auth.uid() then
      raise exception 'o autor não pode aprovar o próprio aviso' using errcode = '42501';
    end if;
    if p_decision = 'approve' and n.status = 'in_review' then
      update public.notices set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = p_notice;
    elsif p_decision = 'publish' and n.status in ('in_review', 'approved') then
      update public.notices set status = 'published', approved_by = coalesce(approved_by, auth.uid()),
        approved_at = coalesce(approved_at, now()), published_at = now() where id = p_notice;
    elsif p_decision = 'return' and n.status in ('in_review', 'approved') then
      update public.notices set status = 'draft', approved_by = null, approved_at = null where id = p_notice;
    elsif p_decision = 'archive' then
      update public.notices set status = 'archived' where id = p_notice;
    else
      raise exception 'transição inválida';
    end if;
  else
    raise exception 'decisão inválida';
  end if;
  perform public.write_audit('notice.' || p_decision, 'notice', p_notice::text, jsonb_build_object('note', p_note),
    jsonb_build_object('status', n.status), null, n.department_id);
end; $$;
revoke all on function public.review_notice(uuid, text, text) from public, anon;
grant execute on function public.review_notice(uuid, text, text) to authenticated;

-- ═══ RLS ═══════════════════════════════════════════════════════════════
alter table public.data_sources enable row level security;
alter table public.data_sync_runs enable row level security;
alter table public.notices enable row level security;
alter table public.works enable row level security;
alter table public.work_updates enable row level security;
alter table public.documents enable row level security;
alter table public.school_calendar_events enable row level security;
alter table public.education_posts enable row level security;
alter table public.public_info_entries enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;

create policy sources_read on public.data_sources for select to anon, authenticated using (true);  -- transparência sobre origem
create policy sources_write on public.data_sources for all to authenticated
  using (public.has_global_permission('settings.manage')) with check (public.has_global_permission('settings.manage'));
create policy sync_read on public.data_sync_runs for select to authenticated using (public.has_global_permission('settings.manage') or public.has_global_permission('audit.read'));

-- Avisos: público lê publicados com audiência pública; cidadão autenticado também lê os de "citizens".
create policy notices_read on public.notices for select to anon, authenticated
  using ((status = 'published' and (audience in ('public', 'school_community') or (audience = 'citizens' and auth.uid() is not null)))
         or author_id = auth.uid()
         or public.has_global_permission('notices.approve') or public.has_permission('notices.draft', department_id));
create policy notices_insert on public.notices for insert to authenticated
  with check (author_id = auth.uid() and status = 'draft' and approved_by is null
              and (public.has_global_permission('notices.draft') or public.has_permission('notices.draft', department_id)
                   or (school_id is not null and public.has_permission('education.manage', department_id, school_id))));
create policy notices_update_draft on public.notices for update to authenticated
  using (author_id = auth.uid() and status = 'draft') with check (author_id = auth.uid() and status = 'draft' and approved_by is null);

create policy works_read on public.works for select to anon, authenticated
  using (publication_status = 'published' or public.has_permission('works.manage', department_id));
create policy works_insert on public.works for insert to authenticated
  with check (created_by = auth.uid() and public.has_permission('works.manage', department_id)
              and (publication_status in ('draft', 'in_review') or public.has_permission('works.publish', department_id)));
create policy works_update on public.works for update to authenticated
  using (public.has_permission('works.manage', department_id))
  with check (public.has_permission('works.manage', department_id)
              and (publication_status in ('draft', 'in_review', 'archived') or public.has_permission('works.publish', department_id)));

create policy work_updates_read on public.work_updates for select to anon, authenticated
  using (exists (select 1 from public.works w where w.id = work_id and (
    (publication_status = 'published' and w.publication_status = 'published') or public.has_permission('works.manage', w.department_id))));
create policy work_updates_write on public.work_updates for all to authenticated
  using (exists (select 1 from public.works w where w.id = work_id and public.has_permission('works.manage', w.department_id)))
  with check (author_id = auth.uid() and exists (select 1 from public.works w where w.id = work_id and public.has_permission('works.manage', w.department_id)
              and (publication_status <> 'published' or public.has_permission('works.publish', w.department_id))));

create policy documents_read on public.documents for select to anon, authenticated
  using ((visibility = 'public' and publication_status = 'published')
         or (visibility = 'internal' and public.is_active_staff())
         or public.has_permission('documents.manage', department_id) or public.has_global_permission('documents.manage'));
create policy documents_write on public.documents for all to authenticated
  using (public.has_permission('documents.manage', department_id) or public.has_global_permission('documents.manage'))
  with check ((public.has_permission('documents.manage', department_id) or public.has_global_permission('documents.manage'))
              and (publication_status <> 'published' or public.has_global_permission('documents.publish')
                   or public.has_permission('documents.publish', department_id)));

create policy calendar_read on public.school_calendar_events for select to anon, authenticated
  using (publication_status = 'published' or public.has_permission('education.manage', department_id, school_id));
create policy calendar_write on public.school_calendar_events for all to authenticated
  using (public.has_permission('education.manage', department_id, school_id))
  with check (author_id = auth.uid() and public.has_permission('education.manage', department_id, school_id)
              and (publication_status <> 'published' or public.has_permission('education.publish', department_id)));

-- Transporte escolar só com permissão específica; nenhuma rota individual é modelada.
create policy edu_posts_read on public.education_posts for select to anon, authenticated
  using (publication_status = 'published' or public.has_permission('education.manage', department_id, school_id)
         or (kind = 'school_transport' and public.has_permission('school_transport.manage', department_id)));
create policy edu_posts_write on public.education_posts for all to authenticated
  using (case when kind = 'school_transport' then public.has_permission('school_transport.manage', department_id)
              else public.has_permission('education.manage', department_id, school_id) end)
  with check (author_id = auth.uid()
              and (case when kind = 'school_transport' then public.has_permission('school_transport.manage', department_id)
                        else public.has_permission('education.manage', department_id, school_id) end)
              and (publication_status <> 'published' or public.has_permission('education.publish', department_id)));

create policy public_info_read on public.public_info_entries for select to anon, authenticated
  using (publication_status = 'published' or public.has_permission('documents.manage', department_id));
create policy public_info_write on public.public_info_entries for all to authenticated
  using (public.has_permission('documents.manage', department_id))
  with check (author_id = auth.uid() and public.has_permission('documents.manage', department_id)
              and (publication_status <> 'published' or public.has_permission('documents.publish', department_id)
                   or public.has_global_permission('documents.publish')));

create policy notifications_own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy prefs_own on public.notification_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
