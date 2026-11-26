import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "@/lib/env/public";

/**
 * Renova a sessão (cookies) antes da renderização e devolve o id do usuário a partir de claims verificadas.
 * getClaims() valida a assinatura do JWT; getSession() nunca é usado para autorizar.
 * `requestHeaders` preserva cabeçalhos adicionados pelo proxy (ex.: nonce da CSP).
 */
export async function refreshSession(request: NextRequest, requestHeaders: Headers) {
  const next = () => NextResponse.next({ request: { headers: requestHeaders } });
  let response = next();
  const config = getSupabasePublicConfig();
  if (!config) return { response, userId: null as string | null, configured: false };

  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = next();
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  let userId: string | null = null;
  try {
    const { data } = await supabase.auth.getClaims();
    const sub = data?.claims?.sub;
    userId = typeof sub === "string" ? sub : null;
  } catch {
    userId = null; // Supabase indisponível: trata como visitante; as páginas exibem o estado adequado.
  }
  return { response, userId, configured: true };
}
