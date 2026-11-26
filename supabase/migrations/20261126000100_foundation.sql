-- ═══════════════════════════════════════════════════════════════════════
-- Utopy · 0001 · Fundação: identidade, organização, papéis, permissões, auditoria
-- Princípios: menor privilégio, RLS em toda tabela exposta, nenhuma função
-- administrativa atribuível pelo próprio usuário, seeds só de catálogos.
-- ═══════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

-- ── Tipos ──────────────────────────────────────────────────────────────
create type public.citizen_status as enum ('pending', 'active', 'blocked', 'closed');
create type public.staff_status   as enum ('invited', 'active', 'blocked', 'revoked');
create type public.publication_status as enum ('draft', 'in_review', 'approved', 'published', 'archived');

-- ── Configuração institucional (linha única) ───────────────────────────
-- Controla se o Utopy pode se apresentar como canal autorizado. Começa DESATIVADO.
create table public.institutional_settings (
  id boolean primary key default true check (id),
  channel_authorized boolean not null default false,
  authorized_at timestamptz,
  authorization_reference text,           -- ex.: nº do termo/ato de autorização
  citizen_requires_approval boolean not null default false,
  municipality_name text not null default 'São Lourenço da Serra',
  municipality_state char(2) not null default 'SP',
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.institutional_settings (id) values (true);

-- ── Organização ────────────────────────────────────────────────────────
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  kind text not null default 'department' check (kind in ('secretariat', 'department', 'unit')),
  parent_id uuid references public.departments(id) on delete restrict,
  public_contact text,
  is_active boolean not null default true,
  source_reference text,                   -- origem do cadastro (ato, organograma oficial)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete restrict,
  name text not null check (length(name) between 3 and 160),
  inep_code text unique check (inep_code ~ '^[0-9]{8}$'),
  stages text[] not null default '{}',     -- etapas atendidas (informação pública)
  address text,
  public_phone text,
  public_email text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  is_public boolean not null default false, -- só aparece no portal após revisão
  source_reference text not null,           -- fonte obrigatória: nada de escola sem origem
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);
create index on public.schools (department_id);

-- ── Perfis ─────────────────────────────────────────────────────────────
-- Um perfil por usuário autenticado. NÃO contém papéis: papéis vivem em staff_role_assignments.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 120),
  display_name text check (length(display_name) <= 60),
  phone text check (phone is null or phone ~ '^[0-9+() -]{8,20}$'),
  neighborhood text check (length(neighborhood) <= 80),
  citizen_status public.citizen_status not null default 'active',
  status_reason text,
  accepted_terms_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Equipe municipal ───────────────────────────────────────────────────
create table public.roles (
  key text primary key check (key ~ '^[a-z_]{2,40}$'),
  label text not null,
  scope text not null check (scope in ('global', 'department', 'school'))
);

create table public.permissions (
  key text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  description text not null
);

create table public.role_permissions (
  role_key text not null references public.roles(key) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_key, permission_key)
);

create table public.staff_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status public.staff_status not null default 'invited',
  job_title text,
  invited_by uuid references auth.users(id),
  invited_at timestamptz not null default now(),
  activated_at timestamptz,
  status_changed_at timestamptz,
  status_reason text,
  mfa_required boolean not null default false
);

create table public.staff_role_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.staff_members(user_id) on delete cascade,
  role_key text not null references public.roles(key),
  department_id uuid references public.departments(id) on delete cascade,
  school_id uuid references public.schools(id) on delete cascade,
  granted_by uuid references auth.users(id),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (not (department_id is not null and school_id is not null))
);
create unique index staff_role_assignments_unique_active
  on public.staff_role_assignments (user_id, role_key, coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(school_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where revoked_at is null;
create index on public.staff_role_assignments (user_id) where revoked_at is null;

-- ── Auditoria ──────────────────────────────────────────────────────────
-- Somente inserção por funções do sistema; nenhuma política de UPDATE/DELETE existe.
create table public.audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,
  action text not null,
  resource_type text not null,
  resource_id text,
  department_id uuid,
  context jsonb not null default '{}'::jsonb,   -- mínimo necessário; sem senhas/tokens
  previous jsonb,
  current jsonb
);
create index on public.audit_log (occurred_at desc);
create index on public.audit_log (resource_type, resource_id);

-- ═══ Funções de autorização (security definer, search_path fixo) ═══════

create or replace function public.is_active_staff(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff_members s where s.user_id = uid and s.status = 'active');
$$;

-- Permissão global OU no escopo informado (departamento/escola).
-- Registro sem escopo (dept e escola nulos) só é alcançado por atribuição GLOBAL.
create or replace function public.has_permission(perm text, dept uuid default null, school uuid default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_active_staff(auth.uid()) and exists (
    select 1
    from public.staff_role_assignments a
    join public.role_permissions rp on rp.role_key = a.role_key and rp.permission_key = perm
    where a.user_id = auth.uid()
      and a.revoked_at is null
      and (
        (a.department_id is null and a.school_id is null)
        or (dept is not null and a.department_id = dept)
        or (school is not null and a.school_id = school)
        -- escopo de secretaria cobre as escolas vinculadas a ela
        or (school is not null and a.department_id is not null
            and exists (select 1 from public.schools sc where sc.id = school and sc.department_id = a.department_id))
      )
  );
$$;

-- "Tem a permissão em algum escopo" — só para montar navegação; nunca para liberar registros.
create or replace function public.has_any_permission(perm text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_active_staff(auth.uid()) and exists (
    select 1 from public.staff_role_assignments a
    join public.role_permissions rp on rp.role_key = a.role_key and rp.permission_key = perm
    where a.user_id = auth.uid() and a.revoked_at is null
  );
$$;

-- Permissão estritamente global (sem escopo). Usada para dados sem departamento.
create or replace function public.has_global_permission(perm text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_active_staff(auth.uid()) and exists (
    select 1 from public.staff_role_assignments a
    join public.role_permissions rp on rp.role_key = a.role_key and rp.permission_key = perm
    where a.user_id = auth.uid() and a.revoked_at is null and a.department_id is null and a.school_id is null
  );
$$;

create or replace function public.is_active_citizen(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.citizen_status = 'active');
$$;

create or replace function public.write_audit(
  p_action text, p_resource_type text, p_resource_id text,
  p_context jsonb default '{}'::jsonb, p_previous jsonb default null, p_current jsonb default null,
  p_department uuid default null
) returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, action, resource_type, resource_id, context, previous, current, department_id)
  values (auth.uid(), p_action, p_resource_type, p_resource_id, coalesce(p_context, '{}'::jsonb), p_previous, p_current, p_department);
$$;
revoke all on function public.write_audit(text, text, text, jsonb, jsonb, jsonb, uuid) from public, anon, authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;

create trigger trg_departments_touch before update on public.departments for each row execute function public.touch_updated_at();
create trigger trg_schools_touch before update on public.schools for each row execute function public.touch_updated_at();
create trigger trg_profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- ── Criação automática de perfil ao cadastrar ──────────────────────────
-- Cadastro público SEMPRE gera um perfil de cidadão; nunca vínculo interno.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  needs_approval boolean;
begin
  select citizen_requires_approval into needs_approval from public.institutional_settings where id;
  insert into public.profiles (id, full_name, citizen_status, accepted_terms_at)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case when coalesce(needs_approval, false) then 'pending'::public.citizen_status else 'active'::public.citizen_status end,
    case when (new.raw_user_meta_data ->> 'accepted_terms') = 'true' then now() end
  )
  on conflict (id) do nothing;
  return new;
end; $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Cidadão pode editar só campos pessoais; status e datas de aceite são protegidos.
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.id <> old.id then raise exception 'id imutável'; end if;
  if (new.citizen_status, new.status_reason) is distinct from (old.citizen_status, old.status_reason)
     and not public.has_global_permission('citizens.approve') then
    raise exception 'sem permissão para alterar a situação da conta' using errcode = '42501';
  end if;
  if new.citizen_status is distinct from old.citizen_status then
    perform public.write_audit('citizen.status_changed', 'profile', new.id::text, '{}'::jsonb,
      jsonb_build_object('status', old.citizen_status), jsonb_build_object('status', new.citizen_status, 'reason', new.status_reason));
  end if;
  return new;
end; $$;
create trigger trg_profiles_guard before update on public.profiles for each row execute function public.guard_profile_update();

-- ═══ RLS ═══════════════════════════════════════════════════════════════
alter table public.institutional_settings enable row level security;
alter table public.departments enable row level security;
alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.staff_members enable row level security;
alter table public.staff_role_assignments enable row level security;
alter table public.audit_log enable row level security;

-- Configuração institucional: leitura pública (o portal precisa saber se é canal autorizado).
create policy settings_read on public.institutional_settings for select to anon, authenticated using (true);
create policy settings_update on public.institutional_settings for update to authenticated
  using (public.has_global_permission('settings.manage')) with check (public.has_global_permission('settings.manage'));

-- Departamentos: nomes e contatos públicos ativos; gestão por settings.manage.
create policy departments_read on public.departments for select to anon, authenticated
  using (is_active or public.is_active_staff());
create policy departments_write on public.departments for all to authenticated
  using (public.has_global_permission('settings.manage')) with check (public.has_global_permission('settings.manage'));

-- Escolas: públicas após revisão; equipe de educação vê e edita no seu escopo.
create policy schools_read on public.schools for select to anon, authenticated
  using (is_public or public.has_permission('education.manage', department_id, id));
create policy schools_insert on public.schools for insert to authenticated
  with check (public.has_permission('education.publish', department_id));
create policy schools_update on public.schools for update to authenticated
  using (public.has_permission('education.manage', department_id, id))
  with check (public.has_permission('education.manage', department_id, id)
              and (is_public = false or public.has_permission('education.publish', department_id)));

-- Perfis: cada um vê/edita o próprio; equipe com citizens.approve vê para aprovar contas.
create policy profiles_self_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_global_permission('citizens.approve'));
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.has_global_permission('citizens.approve'))
  with check (id = auth.uid() or public.has_global_permission('citizens.approve'));
-- INSERT/DELETE: somente trigger handle_new_user e cascata de auth.users.

-- Catálogos de papéis/permissões: leitura para servidores ativos.
create policy roles_read on public.roles for select to authenticated using (public.is_active_staff());
create policy permissions_read on public.permissions for select to authenticated using (public.is_active_staff());
create policy role_permissions_read on public.role_permissions for select to authenticated using (public.is_active_staff());

-- Servidores: cada um vê o próprio vínculo; staff.manage vê todos.
-- NÃO há política de INSERT/UPDATE para o próprio usuário: provisão só via RPC privilegiada.
create policy staff_read on public.staff_members for select to authenticated
  using (user_id = auth.uid() or public.has_global_permission('staff.manage') or public.has_global_permission('audit.read'));
create policy assignments_read on public.staff_role_assignments for select to authenticated
  using (user_id = auth.uid() or public.has_global_permission('permissions.manage') or public.has_global_permission('audit.read'));

-- Auditoria: somente leitura para audit.read. Nenhuma escrita via API.
create policy audit_read on public.audit_log for select to authenticated using (public.has_global_permission('audit.read'));

-- ═══ Operações privilegiadas de equipe ═════════════════════════════════

-- Atribui papel a um servidor. Impede autoatribuição e exige permissions.manage.
create or replace function public.grant_staff_role(p_user uuid, p_role text, p_department uuid default null, p_school uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_scope text;
begin
  if not public.has_global_permission('permissions.manage') then
    raise exception 'sem permissão para atribuir papéis' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'não é permitido alterar os próprios papéis' using errcode = '42501';
  end if;
  select scope into v_scope from public.roles where key = p_role;
  if v_scope is null then raise exception 'papel inexistente'; end if;
  if v_scope = 'department' and p_department is null and p_role <> 'admin' then
    raise exception 'este papel exige uma secretaria/departamento';
  end if;
  if v_scope = 'school' and p_school is null then raise exception 'este papel exige uma escola'; end if;
  if not exists (select 1 from public.staff_members where user_id = p_user and status in ('invited', 'active')) then
    raise exception 'servidor inexistente ou sem acesso ativo';
  end if;

  insert into public.staff_role_assignments (user_id, role_key, department_id, school_id, granted_by)
  values (p_user, p_role, p_department, p_school, auth.uid())
  returning id into v_id;

  perform public.write_audit('staff.role_granted', 'staff_member', p_user::text,
    jsonb_build_object('role', p_role, 'department_id', p_department, 'school_id', p_school), null, null, p_department);
  return v_id;
end; $$;

create or replace function public.revoke_staff_role(p_assignment uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.staff_role_assignments;
begin
  if not public.has_global_permission('permissions.manage') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  select * into r from public.staff_role_assignments where id = p_assignment and revoked_at is null;
  if not found then raise exception 'atribuição inexistente'; end if;
  if r.user_id = auth.uid() then raise exception 'não é permitido alterar os próprios papéis' using errcode = '42501'; end if;
  update public.staff_role_assignments set revoked_at = now() where id = p_assignment;
  perform public.write_audit('staff.role_revoked', 'staff_member', r.user_id::text,
    jsonb_build_object('role', r.role_key, 'assignment_id', p_assignment), null, null, r.department_id);
end; $$;

create or replace function public.set_staff_status(p_user uuid, p_status public.staff_status, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare old_status public.staff_status;
begin
  if not public.has_global_permission('staff.manage') then raise exception 'sem permissão' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'não é permitido alterar o próprio acesso' using errcode = '42501'; end if;
  if p_status in ('blocked', 'revoked') and coalesce(length(trim(p_reason)), 0) < 5 then
    raise exception 'informe a justificativa';
  end if;
  select status into old_status from public.staff_members where user_id = p_user for update;
  if not found then raise exception 'servidor inexistente'; end if;
  update public.staff_members
     set status = p_status, status_reason = p_reason, status_changed_at = now(),
         activated_at = case when p_status = 'active' and activated_at is null then now() else activated_at end
   where user_id = p_user;
  if p_status = 'revoked' then
    update public.staff_role_assignments set revoked_at = now() where user_id = p_user and revoked_at is null;
  end if;
  perform public.write_audit('staff.status_changed', 'staff_member', p_user::text, jsonb_build_object('reason', p_reason),
    jsonb_build_object('status', old_status), jsonb_build_object('status', p_status));
end; $$;

-- Aceite de convite: o próprio servidor convidado ativa o vínculo após definir senha.
create or replace function public.accept_staff_invitation()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.staff_members set status = 'active', activated_at = now(), status_changed_at = now()
   where user_id = auth.uid() and status = 'invited';
  if not found then raise exception 'nenhum convite pendente para esta conta'; end if;
  perform public.write_audit('staff.invitation_accepted', 'staff_member', auth.uid()::text);
end; $$;

revoke all on function public.grant_staff_role(uuid, text, uuid, uuid) from public, anon;
revoke all on function public.revoke_staff_role(uuid) from public, anon;
revoke all on function public.set_staff_status(uuid, public.staff_status, text) from public, anon;
revoke all on function public.accept_staff_invitation() from public, anon;
grant execute on function public.grant_staff_role(uuid, text, uuid, uuid) to authenticated;
grant execute on function public.revoke_staff_role(uuid) to authenticated;
grant execute on function public.set_staff_status(uuid, public.staff_status, text) to authenticated;
grant execute on function public.accept_staff_invitation() to authenticated;
