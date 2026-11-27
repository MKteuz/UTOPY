import { NextResponse, type NextRequest } from "next/server";
import { refreshSession } from "@/lib/supabase/proxy-session";
import { getSupabasePublicConfig } from "@/lib/env/public";

/**
 * Proxy (antigo middleware, renomeado no Next.js 16):
 *  1. gera nonce e Content-Security-Policy por requisição;
 *  2. renova a sessão Supabase;
 *  3. barra cedo visitantes sem sessão em /cidadao e /gestao.
 * ATENÇÃO: isto é só a primeira barreira. Cada página/ação revalida no servidor
 * (src/server/auth/guards.ts) e o banco aplica RLS.
 */
const PROTECTED = ["/cidadao", "/gestao"];

function buildCsp(nonce: string) {
  const isDev = process.env.NODE_ENV === "development";
  const supabase = getSupabasePublicConfig()?.url;
  const supabaseWs = supabase?.replace(/^https:/, "wss:");
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    // Mapa: somente os blocos do OpenStreetMap (atribuição exibida no próprio mapa).
    `img-src 'self' blob: data: https://tile.openstreetmap.org${supabase ? ` ${supabase}` : ""}`,
    "font-src 'self'",
    `connect-src 'self'${supabase ? ` ${supabase} ${supabaseWs}` : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    isDev ? "" : "upgrade-insecure-requests",
  ]
    .filter(Boolean)
    .join("; ");
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const { response, userId, configured } = await refreshSession(request, requestHeaders);
  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED.some((p) => path === p || path.startsWith(`${p}/`));

  // Com Supabase configurado, visitante sem sessão vai para o login.
  // Sem configuração, a própria página explica que a autenticação está pendente (nada é simulado).
  if (isProtected && configured && !userId) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = "";
    url.searchParams.set("next", path);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    redirect.headers.set("Content-Security-Policy", csp);
    return redirect;
  }

  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|icon.svg|brand/|fonts/).*)",
      missing: [{ type: "header", key: "next-router-prefetch" }],
    },
  ],
};
