"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env/public";
import { rateLimit } from "@/lib/security/rate-limit";
import { safeRedirectPath } from "@/lib/security/redirect";
import { fieldErrors, recoverSchema, resetPasswordSchema, signInSchema, signUpSchema } from "@/features/auth/schemas";
import type { FormState } from "@/components/feedback/alert";

const NOT_CONFIGURED: FormState = { status: "error", message: "A autenticação ainda não foi configurada neste ambiente. Nenhuma conta foi criada ou acessada." };

async function clientKey(action: string) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  return `${action}:${ip}`;
}

function limited(action: string, key: string, limit: number): FormState | null {
  const r = rateLimit(`${action}:${key}`, limit, 15 * 60 * 1000);
  return r.ok ? null : { status: "error", message: `Muitas tentativas. Aguarde ${Math.ceil(r.retryAfterMs / 60000)} min e tente novamente.` };
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Revise os campos destacados.", fieldErrors: fieldErrors(parsed.error), data: { email: String(formData.get("email") ?? "") } };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const block = limited("signin", await clientKey(parsed.data.email), 8);
  if (block) return block;

  const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { status: "error", message: "Confirme seu e-mail antes de entrar. Procure a mensagem que enviamos (verifique também o spam).", data: { email: parsed.data.email } };
    }
    // Mensagem única: não revela se o e-mail existe.
    return { status: "error", message: "E-mail ou senha incorretos.", data: { email: parsed.data.email } };
  }

  const fallback = parsed.data.profile === "equipe" ? "/gestao" : "/cidadao";
  let target = safeRedirectPath(parsed.data.next, fallback);
  if (target === fallback && data.user) {
    const { data: staff } = await supabase.from("staff_members").select("status").eq("user_id", data.user.id).maybeSingle();
    if (staff?.status === "active") target = "/gestao";
    if (staff?.status === "invited") target = "/convite";
  }
  redirect(target);
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData);
  const parsed = signUpSchema.safeParse(raw);
  const keep = { fullName: String(raw.fullName ?? ""), email: String(raw.email ?? "") };
  if (!parsed.success) return { status: "error", message: "Revise os campos destacados.", fieldErrors: fieldErrors(parsed.error), data: keep };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ...NOT_CONFIGURED, data: keep };
  const block = limited("signup", await clientKey("ip"), 5);
  if (block) return { ...block, data: keep };

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${publicEnv.NEXT_PUBLIC_APP_URL}/auth/confirm?next=/cidadao`,
      // Metadados só alimentam o perfil de cidadão. Papéis internos NUNCA vêm daqui.
      data: { full_name: parsed.data.fullName, accepted_terms: "true" },
    },
  });
  if (error) {
    if (error.code === "weak_password") {
      return { status: "error", message: "Escolha uma senha mais forte.", fieldErrors: { password: "Senha considerada fraca pelo provedor." }, data: keep };
    }
    if (error.code === "user_already_exists" || error.code === "email_exists") {
      return {
        status: "error",
        message: "Este e-mail já está cadastrado. Entre com sua senha ou use “Esqueci minha senha”.",
        fieldErrors: { email: "Já existe uma conta com este e-mail." },
        data: keep,
      };
    }
    if (error.code === "email_address_invalid") {
      return { status: "error", message: "Revise os campos destacados.", fieldErrors: { email: "Informe um e-mail válido." }, data: keep };
    }
    console.error("[utopy:signup]", error.code);
    return { status: "error", message: "Não foi possível concluir o cadastro agora. Tente novamente em instantes.", data: keep };
  }
  // Confirmação de e-mail desativada no Supabase: a sessão já vem criada e a pessoa entra direto.
  if (data.session) redirect("/cidadao");
  // Fallback: se a confirmação for reativada no Supabase, orienta a pessoa a abrir o link enviado.
  redirect(`/verificar-email?email=${encodeURIComponent(parsed.data.email)}`);
}

export async function recoverPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = recoverSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Revise o e-mail.", fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const block = limited("recover", await clientKey("ip"), 5);
  if (block) return block;
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${publicEnv.NEXT_PUBLIC_APP_URL}/auth/confirm?next=/redefinir-senha`,
  });
  return { status: "success", message: "Se houver uma conta com esse e-mail, enviaremos um link para criar uma nova senha. O link expira em pouco tempo." };
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Revise os campos destacados.", fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { status: "error", message: "O link de redefinição expirou. Solicite um novo." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: "error", message: error.code === "same_password" ? "Use uma senha diferente da anterior." : "Não foi possível alterar a senha. Solicite um novo link." };
  redirect("/cidadao?senha=alterada");
}

/** Aceite de convite: servidor define a senha e ativa o vínculo (RPC accept_staff_invitation). */
export async function acceptInvitationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Revise os campos destacados.", fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { status: "error", message: "Abra o link do convite recebido por e-mail para continuar." };
  const { error: pwError } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (pwError) return { status: "error", message: "Não foi possível definir a senha." };
  const { error } = await supabase.rpc("accept_staff_invitation");
  if (error) return { status: "error", message: "Não há convite pendente para esta conta ou ele foi revogado." };
  redirect("/gestao");
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/");
}
