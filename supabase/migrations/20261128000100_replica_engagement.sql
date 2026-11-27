-- ═══════════════════════════════════════════════════════════════════════
-- Utopy (réplica São Lourenço da Serra) · 0009 · Participação ampliada e
-- informação local com fonte.
--  • Enquetes com categoria, contexto e alternativas travadas após o 1º voto.
--  • "O que está acontecendo em São Lourenço?": assuntos locais com fontes,
--    classificação (oficial / histórico / notícia / proposta comunitária) e atualizações.
--  • Obras com valor de referência ≠ valor contratado, documentos e categoria.
--  • Pontos do mapa com origem da coordenada obrigatória.
--  • Ideias de alimentação escolar (comunitárias, moderadas, com apoios únicos).
--  • Limites de envio no banco (anti-spam) e indicadores agregados sem dados pessoais.
-- Reaproveita permissões existentes: polls.manage, participation.moderate,
-- notices.approve (informação local e mapa) e works.manage/works.publish.
-- ═══════════════════════════════════════════════════════════════════════

-- Conteúdo de carga inicial (importado de fontes públicas) não tem autor humano.
alter table public.polls alter column created_by drop not null;
alter table public.works alter column created_by drop not null;
alter table public.work_updates alter column author_id drop not null;

-- ── Categorias temáticas (comuns a enquetes, assuntos locais e obras) ──
create or replace function public.is_valid_theme(t text)
returns boolean language sql immutable set search_path = '' as $$
  select t in ('infraestrutura', 'educacao', 'saude', 'meio_ambiente', 'seguranca', 'cultura', 'mobilidade', 'lazer', 'alimentacao_escolar', 'geral');
$$;

-- ═══ Enquetes ═══════════════════════════════════════════════════════════
alter table public.polls add column category text not null default 'geral' check (public.is_valid_theme(category));
alter table public.polls add column context text check (length(context) <= 1500);
alter table public.polls add column is_featured boolean not null default false;
create index on public.polls (status, closes_at);

-- Depois do primeiro voto, as alternativas não podem mudar (mudaria o sentido dos votos já dados).
create or replace function public.guard_poll_options()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pid uuid := coalesce(new.poll_id, old.poll_id);
begin
  if exists (select 1 from public.poll_votes v where v.poll_id = pid) then
    if tg_op = 'UPDATE' and (new.label, new.poll_id) is not distinct from (old.label, old.poll_id) then return new; end if;
    raise exception 'a enquete já recebeu votos: as alternativas não podem ser alteradas' using errcode = '42501';
  end if;
  return coalesce(new, old);
end; $$;
create trigger trg_poll_options_guard before insert or update or delete on public.poll_options
  for each row execute function public.guard_poll_options();

-- Votos não são editáveis nem removíveis pelo cidadão (sem política de UPDATE/DELETE).
-- Resultados agregados de todas as enquetes publicadas com resultado público.
create or replace function public.poll_results_overview()
returns table (poll_id uuid, option_id uuid, votes bigint)
language sql stable security definer set search_path = '' as $$
  select o.poll_id, o.id, count(v.citizen_id)
  from public.poll_options o
  join public.polls p on p.id = o.poll_id
  left join public.poll_votes v on v.option_id = o.id
  where (p.status = 'published' and p.results_public) or public.has_global_permission('polls.manage')
  group by o.poll_id, o.id;
$$;
revoke all on function public.poll_results_overview() from public;
grant execute on function public.poll_results_overview() to anon, authenticated;

-- Votos por dia (sem identificar ninguém) — para a gestão consultar votos reais.
create or replace function public.poll_votes_by_day(p_poll uuid)
returns table (day date, votes bigint)
language sql stable security definer set search_path = '' as $$
  select (v.created_at at time zone 'America/Sao_Paulo')::date, count(*)
  from public.poll_votes v
  where v.poll_id = p_poll and public.has_global_permission('polls.manage')
  group by 1 order by 1;
$$;
revoke all on function public.poll_votes_by_day(uuid) from public, anon;
grant execute on function public.poll_votes_by_day(uuid) to authenticated;

-- ═══ Informação local com fonte ═════════════════════════════════════════
create type public.info_classification as enum ('official', 'historical', 'news', 'community');

create table public.local_topics (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  title text not null check (length(title) between 5 and 160),
  summary text not null check (length(summary) between 20 and 400),
  body text not null check (length(body) >= 20),
  classification public.info_classification not null,
  category text not null default 'geral' check (public.is_valid_theme(category)),
  location_text text check (length(location_text) <= 160),
  published_on date not null,           -- data de publicação da informação na origem
  verified_on date not null,            -- última verificação feita pela equipe
  is_featured boolean not null default false,
  related_poll_id uuid references public.polls(id) on delete set null,
  related_work_id uuid references public.works(id) on delete set null,
  publication_status public.publication_status not null default 'draft',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.local_topics (publication_status, published_on desc);

create table public.local_topic_sources (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.local_topics(id) on delete cascade,
  title text not null check (length(title) between 3 and 240),
  publisher text not null check (length(publisher) between 2 and 120),
  url text not null check (url ~ '^https://[^\s]+$'),
  kind text not null default 'primary' check (kind in ('primary', 'press', 'other')),
  published_on date,
  accessed_on date not null,
  position smallint not null default 0,
  unique (topic_id, url)
);

create table public.local_topic_updates (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.local_topics(id) on delete cascade,
  occurred_on date not null,
  title text not null check (length(title) between 3 and 160),
  body text not null check (length(body) >= 10),
  source_url text check (source_url is null or source_url ~ '^https://[^\s]+$'),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index on public.local_topic_updates (topic_id, occurred_on desc);

-- Nada é publicado sem pelo menos uma fonte com link.
create or replace function public.guard_topic_publication()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.publication_status = 'published' and not exists (select 1 from public.local_topic_sources s where s.topic_id = new.id) then
    raise exception 'assunto sem fonte não pode ser publicado';
  end if;
  return new;
end; $$;
create trigger trg_topic_publication before insert or update on public.local_topics
  for each row execute function public.guard_topic_publication();
create trigger trg_local_topics_touch before update on public.local_topics for each row execute function public.touch_updated_at();

-- ═══ Obras: valores documentados e documentos ═══════════════════════════
alter table public.works drop constraint works_status_check;
alter table public.works add constraint works_status_check
  check (status in ('planned', 'bidding', 'contracted', 'in_progress', 'paused', 'completed', 'cancelled'));
alter table public.works add column category text not null default 'infraestrutura' check (public.is_valid_theme(category));
alter table public.works add column reference_value numeric(14,2) check (reference_value >= 0);   -- valor estimado/referencial do edital
alter table public.works add column contracted_value numeric(14,2) check (contracted_value >= 0); -- só com contrato confirmado
alter table public.works add column value_source text;
alter table public.works add column process_reference text check (length(process_reference) <= 200);
alter table public.works add column info_date date;                                               -- data da informação na origem
alter table public.works add column status_note text check (length(status_note) <= 400);
alter table public.works add constraint works_values_sourced
  check ((reference_value is null and contracted_value is null) or value_source is not null);

create table public.work_links (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  title text not null check (length(title) between 3 and 200),
  url text not null check (url ~ '^https://[^\s]+$'),
  kind text not null default 'document' check (kind in ('official_source', 'document', 'photo')),
  photo_authorized boolean not null default false,  -- foto só com autorização registrada
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  check (kind <> 'photo' or photo_authorized),
  unique (work_id, url)
);

-- ═══ Pontos do mapa ═════════════════════════════════════════════════════
create table public.map_places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 3 and 160),
  kind text not null check (kind in ('school', 'public_space', 'public_service', 'work', 'issue', 'interest')),
  description text check (length(description) <= 600),
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  location_precision public.location_precision not null default 'approximate' check (location_precision <> 'none'),
  coordinates_source text not null check (length(coordinates_source) >= 5), -- ex.: OpenStreetMap way/123
  source_url text check (source_url is null or source_url ~ '^https://[^\s]+$'),
  local_topic_id uuid references public.local_topics(id) on delete set null,
  work_id uuid references public.works(id) on delete set null,
  verified_on date not null,
  publication_status public.publication_status not null default 'draft',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_map_places_touch before update on public.map_places for each row execute function public.touch_updated_at();

-- ═══ Alimentação escolar: ideias da comunidade ══════════════════════════
create table public.meal_ideas (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 5 and 120),
  description text not null check (length(description) between 20 and 600),
  origin text not null check (origin in ('platform', 'community')),  -- platform = ponto de partida sugerido pela equipe do Utopy
  author_id uuid references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'published', 'hidden')),
  support_count integer not null default 0,
  moderation_note text check (length(moderation_note) <= 300),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (origin = 'platform' or author_id is not null)
);
create index on public.meal_ideas (status, support_count desc);

create table public.meal_idea_supports (
  idea_id uuid not null references public.meal_ideas(id) on delete cascade,
  citizen_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (idea_id, citizen_id)
);

create or replace function public.sync_meal_idea_supports()
returns trigger language plpgsql security definer set search_path = '' as $$
declare iid uuid := coalesce(new.idea_id, old.idea_id);
begin
  update public.meal_ideas set support_count = (select count(*) from public.meal_idea_supports s where s.idea_id = iid) where id = iid;
  return null;
end; $$;
create trigger trg_meal_supports_count after insert or delete on public.meal_idea_supports
  for each row execute function public.sync_meal_idea_supports();

create or replace function public.guard_meal_idea_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if not public.has_global_permission('participation.moderate') then raise exception 'sem permissão' using errcode = '42501'; end if;
  if (new.title, new.description, new.origin, new.author_id, new.support_count) is distinct from
     (old.title, old.description, old.origin, old.author_id, old.support_count) then
    raise exception 'a moderação só altera a situação da ideia' using errcode = '42501';
  end if;
  new.reviewed_by := auth.uid();
  new.reviewed_at := now();
  return new;
end; $$;
create trigger trg_meal_ideas_guard before update on public.meal_ideas for each row execute function public.guard_meal_idea_update();

create or replace view public.public_meal_ideas with (security_invoker = true) as
  select i.id, i.title, i.description, i.origin, i.support_count, i.created_at,
         case when i.origin = 'community' then public.author_display_name(i.author_id) end as author_name
  from public.meal_ideas i where i.status = 'published';
grant select on public.public_meal_ideas to anon, authenticated;

-- ═══ Limites de envio (anti-spam), aplicados no banco ═══════════════════
-- Não é security definer: conta apenas as linhas do próprio usuário que o RLS já deixa ver.
create or replace function public.enforce_rate_limit()
returns trigger language plpgsql set search_path = '' as $$
declare n integer; col text := tg_argv[0]; lim integer := tg_argv[1]::integer; win interval := tg_argv[2]::interval;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  execute format('select count(*) from %I.%I where %I = $1 and created_at > now() - $2', tg_table_schema, tg_table_name, col)
    into n using auth.uid(), win;
  if n >= lim then
    raise exception 'limite de envios atingido; tente novamente mais tarde' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end; $$;
create trigger trg_rl_proposals_day before insert on public.proposals for each row execute function public.enforce_rate_limit('author_id', '5', '1 day');
create trigger trg_rl_comments_burst before insert on public.proposal_comments for each row execute function public.enforce_rate_limit('author_id', '5', '5 minutes');
create trigger trg_rl_comments_day before insert on public.proposal_comments for each row execute function public.enforce_rate_limit('author_id', '60', '1 day');
create trigger trg_rl_reports_day before insert on public.content_reports for each row execute function public.enforce_rate_limit('reporter_id', '20', '1 day');
create trigger trg_rl_meal_ideas_day before insert on public.meal_ideas for each row execute function public.enforce_rate_limit('author_id', '5', '1 day');

-- ═══ Indicadores de participação (somente contagens reais, sem dados pessoais) ══
create or replace function public.participation_stats()
returns table (poll_votes bigint, poll_participants bigint, open_polls bigint, proposals bigint, supports bigint, comments bigint, meal_ideas bigint, meal_supports bigint)
language sql stable security definer set search_path = '' as $$
  select
    (select count(*) from public.poll_votes v join public.polls p on p.id = v.poll_id where p.status = 'published'),
    (select count(distinct v.citizen_id) from public.poll_votes v join public.polls p on p.id = v.poll_id where p.status = 'published'),
    (select count(*) from public.polls p where p.status = 'published' and (p.opens_at is null or p.opens_at <= now()) and (p.closes_at is null or p.closes_at > now())),
    (select count(*) from public.proposals where deleted_at is null and status not in ('hidden')),
    (select count(*) from public.proposal_supports s join public.proposals p on p.id = s.proposal_id where p.deleted_at is null and p.status <> 'hidden'),
    (select count(*) from public.proposal_comments c join public.proposals p on p.id = c.proposal_id where c.deleted_at is null and not c.is_hidden and p.deleted_at is null and p.status <> 'hidden'),
    (select count(*) from public.meal_ideas where status = 'published' and origin = 'community'),
    (select count(*) from public.meal_idea_supports s join public.meal_ideas i on i.id = s.idea_id where i.status = 'published');
$$;
revoke all on function public.participation_stats() from public;
grant execute on function public.participation_stats() to anon, authenticated;

-- ═══ RLS ═══════════════════════════════════════════════════════════════
alter table public.local_topics enable row level security;
alter table public.local_topic_sources enable row level security;
alter table public.local_topic_updates enable row level security;
alter table public.work_links enable row level security;
alter table public.map_places enable row level security;
alter table public.meal_ideas enable row level security;
alter table public.meal_idea_supports enable row level security;

create policy local_topics_read on public.local_topics for select to anon, authenticated
  using (publication_status = 'published' or public.has_global_permission('notices.approve'));
create policy local_topics_write on public.local_topics for all to authenticated
  using (public.has_global_permission('notices.approve')) with check (public.has_global_permission('notices.approve'));

create policy topic_sources_read on public.local_topic_sources for select to anon, authenticated
  using (exists (select 1 from public.local_topics t where t.id = local_topic_sources.topic_id
                 and (t.publication_status = 'published' or public.has_global_permission('notices.approve'))));
create policy topic_sources_write on public.local_topic_sources for all to authenticated
  using (public.has_global_permission('notices.approve')) with check (public.has_global_permission('notices.approve'));

create policy topic_updates_read on public.local_topic_updates for select to anon, authenticated
  using (exists (select 1 from public.local_topics t where t.id = local_topic_updates.topic_id
                 and (t.publication_status = 'published' or public.has_global_permission('notices.approve'))));
create policy topic_updates_write on public.local_topic_updates for all to authenticated
  using (public.has_global_permission('notices.approve'))
  with check (public.has_global_permission('notices.approve') and (created_by is null or created_by = auth.uid()));

create policy work_links_read on public.work_links for select to anon, authenticated
  using (exists (select 1 from public.works w where w.id = work_links.work_id
                 and (w.publication_status = 'published' or public.has_permission('works.manage', w.department_id))));
create policy work_links_write on public.work_links for all to authenticated
  using (exists (select 1 from public.works w where w.id = work_links.work_id and public.has_permission('works.manage', w.department_id)))
  with check (exists (select 1 from public.works w where w.id = work_links.work_id and public.has_permission('works.manage', w.department_id)));

create policy map_places_read on public.map_places for select to anon, authenticated
  using (publication_status = 'published' or public.has_global_permission('notices.approve'));
create policy map_places_write on public.map_places for all to authenticated
  using (public.has_global_permission('notices.approve')) with check (public.has_global_permission('notices.approve'));

create policy meal_ideas_read on public.meal_ideas for select to anon, authenticated
  using (status = 'published' or author_id = auth.uid() or public.has_global_permission('participation.moderate'));
create policy meal_ideas_insert on public.meal_ideas for insert to authenticated
  with check (author_id = auth.uid() and origin = 'community' and status = 'pending' and support_count = 0
              and reviewed_by is null and public.is_active_citizen());
create policy meal_ideas_moderate on public.meal_ideas for update to authenticated
  using (public.has_global_permission('participation.moderate')) with check (public.has_global_permission('participation.moderate'));
create policy meal_ideas_delete_own on public.meal_ideas for delete to authenticated
  using ((author_id = auth.uid() and status = 'pending') or public.has_global_permission('participation.moderate'));

create policy meal_supports_read_own on public.meal_idea_supports for select to authenticated using (citizen_id = auth.uid());
create policy meal_supports_insert on public.meal_idea_supports for insert to authenticated
  with check (citizen_id = auth.uid() and public.is_active_citizen()
              and exists (select 1 from public.meal_ideas i where i.id = meal_idea_supports.idea_id and i.status = 'published'
                          and i.author_id is distinct from auth.uid()));
create policy meal_supports_delete_own on public.meal_idea_supports for delete to authenticated using (citizen_id = auth.uid());

-- Os comentários e apoios do próprio usuário (histórico de participação) já são legíveis
-- pelas políticas existentes: comments_read (autor), supports_read_own, poll_votes_own.
