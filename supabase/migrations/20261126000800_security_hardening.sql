-- ═══════════════════════════════════════════════════════════════════════
-- Utopy · 0008 · Endurecimento (achados do verificador de segurança do Supabase)
-- 1) Funções de gatilho não devem ser chamáveis pela API (RPC /rest/v1/rpc).
--    Gatilhos checam EXECUTE apenas na criação; revogar depois é seguro.
-- 2) Função imutável sem search_path fixo.
-- Mantidas executáveis de propósito: has_permission, has_global_permission,
-- has_any_permission, is_active_staff, is_active_citizen, can_access_request_folder
-- e author_display_name — usadas por políticas RLS e pela view pública.
-- ═══════════════════════════════════════════════════════════════════════

alter function public.request_transition_allowed(public.request_status, public.request_status, text) set search_path = '';

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_profile_update() from public, anon, authenticated;
revoke execute on function public.audit_admin_change() from public, anon, authenticated;
revoke execute on function public.log_service_request_created() from public, anon, authenticated;
revoke execute on function public.notify_request_event() from public, anon, authenticated;
revoke execute on function public.on_request_message() from public, anon, authenticated;
revoke execute on function public.prepare_service_request() from public, anon, authenticated;
revoke execute on function public.sync_proposal_counters() from public, anon, authenticated;
