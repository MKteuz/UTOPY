-- ═══════════════════════════════════════════════════════════════════════
-- Utopy · 0007 · Storage, privilégios por coluna, auditoria genérica e
-- catálogo de papéis/permissões (dados de referência necessários em produção).
-- O catálogo espelha src/domain/permissions.ts — um teste garante a paridade.
-- ═══════════════════════════════════════════════════════════════════════

-- ── Buckets ──
-- request-attachments  privado  anexos de solicitações (URL assinada, curta)
-- internal-documents   privado  documentos internos/restritos
-- public-documents     público  somente documentos aprovados para publicação
-- public-media         público  fotos de obras/avisos após revisão
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('request-attachments', 'request-attachments', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('internal-documents',  'internal-documents',  false, 26214400, array['application/pdf', 'image/jpeg', 'image/png', 'text/csv']),
  ('public-documents',    'public-documents',    true,  26214400, array['application/pdf', 'text/csv']),
  ('public-media',        'public-media',        true,  5242880,  array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Caminho obrigatório: <request_id>/<uuid>.<ext>. O primeiro segmento amarra o arquivo à solicitação.
create or replace function public.can_access_request_folder(p_folder text, p_write boolean)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare r public.service_requests; v_id uuid;
begin
  begin v_id := p_folder::uuid; exception when others then return false; end;
  select * into r from public.service_requests where id = v_id;
  if not found then return false; end if;
  if r.citizen_id = auth.uid() then
    return not p_write or (r.status in ('draft', 'submitted', 'waiting_citizen') and public.is_active_citizen());
  end if;
  return case when p_write then public.has_permission('requests.respond', r.department_id, r.school_id)
              else public.has_permission('requests.read', r.department_id, r.school_id) end;
end; $$;

create policy "attachments: leitura" on storage.objects for select to authenticated
  using (bucket_id = 'request-attachments' and public.can_access_request_folder((storage.foldername(name))[1], false));
create policy "attachments: envio" on storage.objects for insert to authenticated
  with check (bucket_id = 'request-attachments' and owner = auth.uid()
              and public.can_access_request_folder((storage.foldername(name))[1], true)
              and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$');
-- Sem UPDATE/DELETE pelo cliente: remoção é lógica (service_request_attachments.removed_at) e auditável.

create policy "internos: leitura" on storage.objects for select to authenticated
  using (bucket_id = 'internal-documents' and public.is_active_staff());
create policy "internos: envio" on storage.objects for insert to authenticated
  with check (bucket_id = 'internal-documents' and public.has_any_permission('documents.manage'));

create policy "publicos: envio" on storage.objects for insert to authenticated
  with check (bucket_id in ('public-documents', 'public-media')
              and (public.has_any_permission('documents.publish') or public.has_any_permission('works.publish')
                   or public.has_any_permission('notices.approve')));

-- ── Privilégios por coluna (defesa em profundidade além das políticas) ──
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke update on public.profiles from authenticated;
grant update (full_name, display_name, phone, neighborhood, citizen_status, status_reason) on public.profiles to authenticated;

revoke update on public.ombudsman_reports from authenticated;
grant update (status) on public.ombudsman_reports to authenticated;

revoke update on public.proposal_comments from authenticated;
grant update (body, deleted_at, is_hidden) on public.proposal_comments to authenticated;

revoke update on public.proposals from authenticated;
grant update (title, problem, proposal, beneficiaries, neighborhood, topic_id, deleted_at, status, official_response, official_response_at, linked_work_id) on public.proposals to authenticated;

revoke update on public.service_requests from authenticated;
grant update (title, description, location_precision, location_text, latitude, longitude, public_visibility, category_id, school_id) on public.service_requests to authenticated;

-- Auditoria e eventos: imutáveis pela API.
revoke insert, update, delete on public.audit_log from anon, authenticated;
revoke update, delete on public.service_request_events, public.information_request_events, public.ombudsman_events, public.moderation_actions from anon, authenticated;

-- ── Auditoria genérica de cadastros administrativos ──
create or replace function public.audit_admin_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id text; v_dept uuid;
begin
  v_id := coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id'), (to_jsonb(new) ->> 'user_id'), (to_jsonb(old) ->> 'user_id'));
  v_dept := nullif(coalesce(to_jsonb(new) ->> 'department_id', to_jsonb(old) ->> 'department_id'), '')::uuid;
  insert into public.audit_log (actor_id, action, resource_type, resource_id, department_id, previous, current)
  values (auth.uid(), lower(tg_op), tg_table_name, v_id, v_dept,
          case when tg_op <> 'INSERT' then to_jsonb(old) - 'body' - 'description' end,
          case when tg_op <> 'DELETE' then to_jsonb(new) - 'body' - 'description' end);
  return null;
end; $$;

do $$
declare t text;
begin
  foreach t in array array['departments', 'schools', 'service_categories', 'staff_members', 'works', 'work_updates', 'documents',
                           'notices', 'school_calendar_events', 'education_posts', 'public_info_entries', 'schedulable_services',
                           'service_units', 'polls', 'data_sources', 'institutional_settings']
  loop
    execute format('create trigger trg_audit_%1$s after insert or update or delete on public.%1$I for each row execute function public.audit_admin_change()', t);
  end loop;
end $$;

-- ── Catálogo de papéis e permissões ──
insert into public.permissions (key, description) values
  ('requests.read', 'requests.read'),
  ('requests.triage', 'requests.triage'),
  ('requests.assign', 'requests.assign'),
  ('requests.respond', 'requests.respond'),
  ('requests.change_status', 'requests.change_status'),
  ('requests.internal_notes', 'requests.internal_notes'),
  ('ombudsman.read', 'ombudsman.read'),
  ('ombudsman.handle', 'ombudsman.handle'),
  ('information_requests.read', 'information_requests.read'),
  ('information_requests.handle', 'information_requests.handle'),
  ('appointments.manage', 'appointments.manage'),
  ('works.manage', 'works.manage'),
  ('works.publish', 'works.publish'),
  ('notices.draft', 'notices.draft'),
  ('notices.approve', 'notices.approve'),
  ('education.manage', 'education.manage'),
  ('education.publish', 'education.publish'),
  ('school_transport.manage', 'school_transport.manage'),
  ('documents.manage', 'documents.manage'),
  ('documents.publish', 'documents.publish'),
  ('participation.moderate', 'participation.moderate'),
  ('polls.manage', 'polls.manage'),
  ('citizens.approve', 'citizens.approve'),
  ('staff.manage', 'staff.manage'),
  ('permissions.manage', 'permissions.manage'),
  ('audit.read', 'audit.read'),
  ('reports.read', 'reports.read'),
  ('reports.export', 'reports.export'),
  ('settings.manage', 'settings.manage');

insert into public.roles (key, label, scope) values
  ('admin', 'Administrador geral', 'global'),
  ('department_manager', 'Gestor de secretaria/departamento', 'department'),
  ('service_desk', 'Atendimento', 'department'),
  ('ombudsman', 'Ouvidoria', 'global'),
  ('works_infrastructure', 'Obras e infraestrutura', 'department'),
  ('auditor', 'Auditoria/controladoria', 'global'),
  ('communication', 'Comunicação institucional', 'global'),
  ('education_secretariat', 'Secretaria de Educação', 'department'),
  ('school_director', 'Direção escolar', 'school'),
  ('school_coordinator', 'Coordenação escolar', 'school'),
  ('school_transport', 'Transporte escolar', 'department');

insert into public.role_permissions (role_key, permission_key) values
  ('admin', 'requests.read'),
  ('admin', 'requests.triage'),
  ('admin', 'requests.assign'),
  ('admin', 'requests.respond'),
  ('admin', 'requests.change_status'),
  ('admin', 'requests.internal_notes'),
  ('admin', 'ombudsman.read'),
  ('admin', 'ombudsman.handle'),
  ('admin', 'information_requests.read'),
  ('admin', 'information_requests.handle'),
  ('admin', 'appointments.manage'),
  ('admin', 'works.manage'),
  ('admin', 'works.publish'),
  ('admin', 'notices.draft'),
  ('admin', 'notices.approve'),
  ('admin', 'education.manage'),
  ('admin', 'education.publish'),
  ('admin', 'school_transport.manage'),
  ('admin', 'documents.manage'),
  ('admin', 'documents.publish'),
  ('admin', 'participation.moderate'),
  ('admin', 'polls.manage'),
  ('admin', 'citizens.approve'),
  ('admin', 'staff.manage'),
  ('admin', 'permissions.manage'),
  ('admin', 'audit.read'),
  ('admin', 'reports.read'),
  ('admin', 'reports.export'),
  ('admin', 'settings.manage'),
  ('department_manager', 'requests.read'),
  ('department_manager', 'requests.triage'),
  ('department_manager', 'requests.assign'),
  ('department_manager', 'requests.respond'),
  ('department_manager', 'requests.change_status'),
  ('department_manager', 'requests.internal_notes'),
  ('department_manager', 'appointments.manage'),
  ('department_manager', 'notices.draft'),
  ('department_manager', 'documents.manage'),
  ('department_manager', 'reports.read'),
  ('service_desk', 'requests.read'),
  ('service_desk', 'requests.triage'),
  ('service_desk', 'requests.assign'),
  ('service_desk', 'requests.respond'),
  ('service_desk', 'requests.change_status'),
  ('service_desk', 'requests.internal_notes'),
  ('ombudsman', 'ombudsman.read'),
  ('ombudsman', 'ombudsman.handle'),
  ('ombudsman', 'information_requests.read'),
  ('ombudsman', 'information_requests.handle'),
  ('works_infrastructure', 'works.manage'),
  ('works_infrastructure', 'requests.read'),
  ('works_infrastructure', 'requests.respond'),
  ('works_infrastructure', 'requests.change_status'),
  ('works_infrastructure', 'requests.internal_notes'),
  ('auditor', 'audit.read'),
  ('auditor', 'reports.read'),
  ('communication', 'notices.draft'),
  ('communication', 'notices.approve'),
  ('communication', 'polls.manage'),
  ('communication', 'participation.moderate'),
  ('communication', 'documents.publish'),
  ('education_secretariat', 'education.manage'),
  ('education_secretariat', 'education.publish'),
  ('education_secretariat', 'school_transport.manage'),
  ('education_secretariat', 'requests.read'),
  ('education_secretariat', 'requests.respond'),
  ('education_secretariat', 'requests.change_status'),
  ('education_secretariat', 'requests.internal_notes'),
  ('education_secretariat', 'notices.draft'),
  ('education_secretariat', 'reports.read'),
  ('school_director', 'education.manage'),
  ('school_director', 'requests.read'),
  ('school_director', 'requests.internal_notes'),
  ('school_coordinator', 'education.manage'),
  ('school_transport', 'school_transport.manage');


-- ── Registro de exportações sensíveis ──
create or replace function public.log_report_export(p_report text, p_filters jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_any_permission('reports.export') then raise exception 'sem permissão' using errcode = '42501'; end if;
  perform public.write_audit('report.exported', 'report', p_report, coalesce(p_filters, '{}'::jsonb));
end; $$;
revoke all on function public.log_report_export(text, jsonb) from public, anon;
grant execute on function public.log_report_export(text, jsonb) to authenticated;
