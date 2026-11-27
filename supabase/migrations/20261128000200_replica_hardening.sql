-- Utopy (réplica) · Funções de gatilho não devem ser chamáveis pela API (mesmo padrão da 0008).
revoke execute on function public.guard_poll_options() from public, anon, authenticated;
revoke execute on function public.sync_meal_idea_supports() from public, anon, authenticated;
