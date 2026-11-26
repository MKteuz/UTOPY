import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "@/lib/env/public";

/**
 * Cliente Supabase para Server Components, Server Actions e Route Handlers.
 * Usa a chave publicável + cookies da sessão: todas as consultas passam pelas políticas RLS
 * com a identidade do usuário. Retorna null quando o Supabase ainda não foi configurado.
 */
export async function createSupabaseServerClient() {
  const config = getSupabasePublicConfig();
  if (!config) return null;
  const cookieStore = await cookies();
  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Chamado a partir de um Server Component: cookies são somente leitura.
          // O proxy (src/proxy.ts) já renova a sessão a cada navegação.
        }
      },
    },
  });
}

export type ServerSupabase = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;
