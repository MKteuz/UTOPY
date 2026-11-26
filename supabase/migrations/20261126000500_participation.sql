-- ═══════════════════════════════════════════════════════════════════════
-- Utopy · 0005 · Participação: propostas, comentários (com respostas),
-- apoios únicos, denúncias, moderação e enquetes.
-- Preserva o módulo "Comunidade" do protótipo, agora persistente e moderável.
-- ═══════════════════════════════════════════════════════════════════════

create type public.proposal_status as enum ('published', 'under_review', 'answered', 'linked_to_work', 'archived', 'hidden');
create type public.report_status as enum ('open', 'dismissed', 'actioned');

create table public.proposal_topics (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 3 and 60),
  is_active boolean not null default true
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete restrict,
  topic_id uuid not null references public.proposal_topics(id),
  title text not null check (length(title) between 10 and 90),
  problem text not null check (length(problem) between 30 and 600),
  proposal text not null check (length(proposal) between 30 and 600),
  beneficiaries text check (length(beneficiaries) <= 140),
  neighborhood text check (length(neighborhood) <= 80),   -- texto livre: sem bairros inventados
  status public.proposal_status not null default 'published',
  official_response text,                               -- só a gestão escreve (coluna protegida)
  official_response_at timestamptz,
  linked_work_id uuid,                                  -- FK adicionada em 0006
  support_count integer not null default 0,
  comment_count integer not null default 0,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.proposals (status, created_at desc) where deleted_at is null;
create index on public.proposals (author_id);

create table public.proposal_comments (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  parent_id uuid references public.proposal_comments(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (length(body) between 3 and 1000),
  is_hidden boolean not null default false,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.proposal_comments (proposal_id, created_at);

-- Um apoio por cidadão por proposta: chave primária composta.
create table public.proposal_supports (
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  citizen_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (proposal_id, citizen_id)
);

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  proposal_id uuid references public.proposals(id) on delete cascade,
  comment_id uuid references public.proposal_comments(id) on delete cascade,
  reason text not null check (reason in ('personal_data', 'offensive', 'spam', 'misinformation', 'other')),
  details text check (length(details) <= 500),
  status public.report_status not null default 'open',
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check ((proposal_id is null) <> (comment_id is null))
);
create unique index content_reports_once on public.content_reports (reporter_id, coalesce(proposal_id, comment_id)) where status = 'open';

create table public.moderation_actions (
  id bigint generated always as identity primary key,
  moderator_id uuid not null,
  target_type text not null check (target_type in ('proposal', 'comment')),
  target_id uuid not null,
  action text not null check (action in ('hide', 'restore', 'answer', 'archive', 'dismiss_report')),
  reason text not null check (length(reason) >= 5),
  created_at timestamptz not null default now()
);

-- Enquetes
create table public.polls (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 5 and 160),
  description text,
  department_id uuid references public.departments(id),
  status public.publication_status not null default 'draft',
  opens_at timestamptz,
  closes_at timestamptz,
  one_vote_per_citizen boolean not null default true,
  results_public boolean not null default false,
  created_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);
create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  label text not null check (length(label) between 1 and 120),
  position smallint not null default 0
);
create table public.poll_votes (
  poll_id uuid not null references public.polls(id) on delete cascade,
  option_id uuid not null references public.poll_options(id) on delete cascade,
  citizen_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (poll_id, citizen_id)       -- voto único por enquete
);

-- ═══ Contadores e regras ═══════════════════════════════════════════════
create or replace function public.sync_proposal_counters()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'proposal_supports' then
    update public.proposals set support_count = (select count(*) from public.proposal_supports s where s.proposal_id = coalesce(new.proposal_id, old.proposal_id))
     where id = coalesce(new.proposal_id, old.proposal_id);
  else
    update public.proposals set comment_count = (select count(*) from public.proposal_comments c
       where c.proposal_id = coalesce(new.proposal_id, old.proposal_id) and c.deleted_at is null and not c.is_hidden)
     where id = coalesce(new.proposal_id, old.proposal_id);
  end if;
  return null;
end; $$;
create trigger trg_supports_count after insert or delete on public.proposal_supports for each row execute function public.sync_proposal_counters();
create trigger trg_comments_count after insert or update or delete on public.proposal_comments for each row execute function public.sync_proposal_counters();

-- Autor edita só o próprio conteúdo; campos de estado/resposta/contadores ficam com o sistema e a moderação.
create or replace function public.guard_proposal_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if public.has_global_permission('participation.moderate') then return new; end if;
  if old.author_id <> auth.uid() then raise exception 'sem permissão' using errcode = '42501'; end if;
  if (new.status, new.official_response, new.official_response_at, new.linked_work_id, new.support_count, new.comment_count, new.author_id)
     is distinct from (old.status, old.official_response, old.official_response_at, old.linked_work_id, old.support_count, old.comment_count, old.author_id) then
    raise exception 'campos controlados pela gestão' using errcode = '42501';
  end if;
  if old.status not in ('published') then raise exception 'proposta não pode mais ser editada'; end if;
  new.edited_at := now();
  return new;
end; $$;
create trigger trg_proposals_guard before update on public.proposals for each row execute function public.guard_proposal_update();

create or replace function public.guard_comment_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if public.has_global_permission('participation.moderate') then return new; end if;
  if old.author_id <> auth.uid() or new.is_hidden is distinct from old.is_hidden
     or (new.proposal_id, new.parent_id, new.author_id) is distinct from (old.proposal_id, old.parent_id, old.author_id) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  new.edited_at := now();
  return new;
end; $$;
create trigger trg_comments_guard before update on public.proposal_comments for each row execute function public.guard_comment_update();

-- Respostas: no máximo um nível (resposta a comentário raiz), para manter a conversa legível.
create or replace function public.guard_comment_depth()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.parent_id is not null and exists (select 1 from public.proposal_comments p where p.id = new.parent_id and (p.parent_id is not null or p.proposal_id <> new.proposal_id)) then
    raise exception 'resposta inválida';
  end if;
  return new;
end; $$;
create trigger trg_comments_depth before insert on public.proposal_comments for each row execute function public.guard_comment_depth();

create or replace function public.moderate_content(p_type text, p_id uuid, p_action text, p_reason text, p_response text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_global_permission('participation.moderate') then raise exception 'sem permissão' using errcode = '42501'; end if;
  if coalesce(length(trim(p_reason)), 0) < 5 then raise exception 'informe a justificativa'; end if;
  if p_type = 'proposal' then
    update public.proposals set
      status = case p_action when 'hide' then 'hidden'::public.proposal_status when 'restore' then 'published'
                             when 'archive' then 'archived' when 'answer' then 'answered' else status end,
      official_response = case when p_action = 'answer' then p_response else official_response end,
      official_response_at = case when p_action = 'answer' then now() else official_response_at end
    where id = p_id;
  elsif p_type = 'comment' then
    update public.proposal_comments set is_hidden = (p_action = 'hide') where id = p_id and p_action in ('hide', 'restore');
  end if;
  insert into public.moderation_actions (moderator_id, target_type, target_id, action, reason) values (auth.uid(), p_type, p_id, p_action, p_reason);
  update public.content_reports set status = case when p_action = 'dismiss_report' then 'dismissed'::public.report_status else 'actioned' end,
    resolved_by = auth.uid(), resolved_at = now()
   where status = 'open' and (proposal_id = p_id or comment_id = p_id);
  perform public.write_audit('participation.' || p_action, p_type, p_id::text, jsonb_build_object('reason', p_reason));
end; $$;
revoke all on function public.moderate_content(text, uuid, text, text, text) from public, anon;
grant execute on function public.moderate_content(text, uuid, text, text, text) to authenticated;

-- ═══ RLS ═══════════════════════════════════════════════════════════════
alter table public.proposal_topics enable row level security;
alter table public.proposals enable row level security;
alter table public.proposal_comments enable row level security;
alter table public.proposal_supports enable row level security;
alter table public.content_reports enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;

create policy topics_read on public.proposal_topics for select to anon, authenticated using (is_active or public.has_global_permission('participation.moderate'));
create policy topics_write on public.proposal_topics for all to authenticated
  using (public.has_global_permission('participation.moderate')) with check (public.has_global_permission('participation.moderate'));

-- Propostas: leitura pública do que não está oculto/excluído; o autor vê as próprias; moderação vê tudo.
create policy proposals_read on public.proposals for select to anon, authenticated
  using ((deleted_at is null and status <> 'hidden') or author_id = auth.uid() or public.has_global_permission('participation.moderate'));
create policy proposals_insert on public.proposals for insert to authenticated
  with check (author_id = auth.uid() and public.is_active_citizen() and status = 'published'
              and official_response is null and support_count = 0 and comment_count = 0 and linked_work_id is null);
create policy proposals_update on public.proposals for update to authenticated
  using (author_id = auth.uid() or public.has_global_permission('participation.moderate'))
  with check (author_id = auth.uid() or public.has_global_permission('participation.moderate'));

create policy comments_read on public.proposal_comments for select to anon, authenticated
  using ((deleted_at is null and not is_hidden) or author_id = auth.uid() or public.has_global_permission('participation.moderate'));
create policy comments_insert on public.proposal_comments for insert to authenticated
  with check (author_id = auth.uid() and public.is_active_citizen() and not is_hidden
              and exists (select 1 from public.proposals p where p.id = proposal_id and p.status in ('published', 'under_review', 'answered') and p.deleted_at is null));
create policy comments_update on public.proposal_comments for update to authenticated
  using (author_id = auth.uid() or public.has_global_permission('participation.moderate'))
  with check (author_id = auth.uid() or public.has_global_permission('participation.moderate'));

create policy supports_read_own on public.proposal_supports for select to authenticated using (citizen_id = auth.uid());
create policy supports_insert on public.proposal_supports for insert to authenticated
  with check (citizen_id = auth.uid() and public.is_active_citizen()
              and exists (select 1 from public.proposals p where p.id = proposal_id and p.status in ('published', 'under_review') and p.author_id <> auth.uid()));
create policy supports_delete on public.proposal_supports for delete to authenticated using (citizen_id = auth.uid());

create policy reports_insert on public.content_reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open');
create policy reports_read on public.content_reports for select to authenticated
  using (reporter_id = auth.uid() or public.has_global_permission('participation.moderate'));

create policy moderation_read on public.moderation_actions for select to authenticated
  using (public.has_global_permission('participation.moderate') or public.has_global_permission('audit.read'));

create policy polls_read on public.polls for select to anon, authenticated
  using (status = 'published' or public.has_global_permission('polls.manage'));
create policy polls_write on public.polls for all to authenticated
  using (public.has_global_permission('polls.manage')) with check (public.has_global_permission('polls.manage'));
create policy poll_options_read on public.poll_options for select to anon, authenticated
  using (exists (select 1 from public.polls p where p.id = poll_id and (p.status = 'published' or public.has_global_permission('polls.manage'))));
create policy poll_options_write on public.poll_options for all to authenticated
  using (public.has_global_permission('polls.manage')) with check (public.has_global_permission('polls.manage'));
create policy poll_votes_own on public.poll_votes for select to authenticated using (citizen_id = auth.uid());
create policy poll_votes_insert on public.poll_votes for insert to authenticated
  with check (citizen_id = auth.uid() and public.is_active_citizen() and exists (
    select 1 from public.polls p join public.poll_options o on o.poll_id = p.id
    where p.id = poll_id and o.id = option_id and p.status = 'published'
      and (p.opens_at is null or p.opens_at <= now()) and (p.closes_at is null or p.closes_at > now())));

-- Resultado agregado de enquete: só quando o resultado for público (ou para quem gere enquetes).
create or replace function public.poll_results(p_poll uuid)
returns table (option_id uuid, votes bigint) language sql stable security definer set search_path = '' as $$
  select o.id, count(v.citizen_id)
  from public.poll_options o left join public.poll_votes v on v.option_id = o.id
  where o.poll_id = p_poll
    and exists (select 1 from public.polls p where p.id = p_poll and ((p.status = 'published' and p.results_public) or public.has_global_permission('polls.manage')))
  group by o.id;
$$;
grant execute on function public.poll_results(uuid) to anon, authenticated;

-- Nome público do autor: apenas nome de exibição (ou primeiro nome). Nunca e-mail, telefone ou bairro do perfil.
create or replace function public.author_display_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(display_name), ''), nullif(split_part(trim(full_name), ' ', 1), ''), 'Cidadão')
  from public.profiles where id = p_user;
$$;
grant execute on function public.author_display_name(uuid) to anon, authenticated;

create or replace view public.public_proposals with (security_invoker = true) as
  select p.id, p.title, p.problem, p.proposal, p.beneficiaries, p.neighborhood, p.status, p.official_response,
         p.official_response_at, p.support_count, p.comment_count, p.created_at, p.edited_at, p.topic_id,
         t.name as topic_name, p.author_id, public.author_display_name(p.author_id) as author_name
  from public.proposals p
  join public.proposal_topics t on t.id = p.topic_id
  where p.deleted_at is null and p.status <> 'hidden';
grant select on public.public_proposals to anon, authenticated;
