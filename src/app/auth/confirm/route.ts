import { type NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/security/redirect";

const TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Retorno dos e-mails do Supabase Auth (confirmação, convite, recuperação).
 * Aceita dois formatos de link:
 *  1. token_hash + type (template personalizado, recomendado para SSR):
 *     {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<tipo>
 *  2. code (template padrão do Supabase, {{ .ConfirmationURL }}, fluxo PKCE):
 *     o Supabase verifica o e-mail e redireciona para emailRedirectTo?code=...
 * O destino é sempre interno.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const code = searchParams.get("code");
  const type = searchParams.get("type") as EmailOtpType | null;
  const fallback = type === "invite" ? "/convite" : type === "recovery" ? "/redefinir-senha" : "/cidadao";
  const next = safeRedirectPath(searchParams.get("next"), fallback);

  const supabase = await createSupabaseServerClient();
  if (supabase && tokenHash && type && TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(type === "invite" ? "/convite" : next, origin));
  }
  if (supabase && code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
    // Link aberto em outro navegador/dispositivo: o e-mail já foi confirmado pelo Supabase,
    // mas a sessão não pode ser criada aqui. Basta entrar com e-mail e senha.
    return NextResponse.redirect(new URL("/entrar?confirmado=1", origin));
  }
  return NextResponse.redirect(new URL("/entrar?erro=link", origin));
}
