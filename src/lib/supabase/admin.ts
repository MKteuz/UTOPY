import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/env/public";
import { serverEnv } from "@/lib/env/server";

/**
 * Cliente PRIVILEGIADO (ignora RLS). Uso restrito a operações que exigem a chave secreta:
 * convite, bloqueio e desativação de contas de servidores (auth.admin).
 * Toda chamada deve ser precedida de verificação de permissão no servidor e gerar auditoria.
 * Nunca use para consultas comuns.
 */
export function createSupabaseAdminClient() {
  const config = getSupabasePublicConfig();
  const secret = serverEnv.SUPABASE_SECRET_KEY;
  if (!config || !secret) return null;
  return createClient(config.url, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
