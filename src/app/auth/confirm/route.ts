import { type NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/security/redirect";

const TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Retorno dos e-mails do Supabase Auth (confirmação, convite, recuperação).
 * Usa token_hash + verifyOtp (fluxo recomendado para SSR). O destino é sempre interno.
 * Templates de e-mail devem apontar para: {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<tipo>
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const fallback = type === "invite" ? "/convite" : type === "recovery" ? "/redefinir-senha" : "/cidadao";
  const next = safeRedirectPath(searchParams.get("next"), fallback);

  const supabase = await createSupabaseServerClient();
  if (supabase && tokenHash && type && TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(type === "invite" ? "/convite" : next, origin));
  }
  return NextResponse.redirect(new URL("/entrar?erro=link", origin));
}
