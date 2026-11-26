import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "@/features/auth/forms";
import { AuthSetupNotice } from "@/features/auth/setup-notice";
import { Alert } from "@/components/feedback/alert";
import { isSupabaseConfigured } from "@/lib/env/public";
import { safeRedirectPath } from "@/lib/security/redirect";

export const metadata: Metadata = { title: "Entrar" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; perfil?: string; erro?: string; confirmado?: string }> }) {
  const sp = await searchParams;
  const profile = sp.perfil === "equipe" ? "equipe" : "cidadao";
  const configured = isSupabaseConfigured();
  const next = sp.next ? safeRedirectPath(sp.next) : undefined;
  return (
    <>
      <div>
        <h1>Entrar no Utopy</h1>
        <p className="lead">{profile === "equipe" ? "Acesso da equipe municipal, com a conta criada pelo convite." : "Acompanhe suas solicitações, agendamentos e propostas."}</p>
      </div>
      <nav className="segmented" aria-label="Tipo de acesso" style={{ alignSelf: "start" }}>
        <Link href={`/entrar${next ? `?next=${encodeURIComponent(next)}` : ""}`} aria-current={profile === "cidadao" ? "page" : undefined}>Cidadão</Link>
        <Link href={`/entrar?perfil=equipe${next ? `&next=${encodeURIComponent(next)}` : ""}`} aria-current={profile === "equipe" ? "page" : undefined}>Equipe municipal</Link>
      </nav>
      {!configured && <AuthSetupNotice />}
      {sp.erro === "link" && <Alert tone="danger" live>O link expirou ou já foi usado. Solicite um novo.</Alert>}
      {sp.confirmado === "1" && <Alert tone="success" live>E-mail confirmado! Entre com seu e-mail e senha.</Alert>}
      <SignInForm next={next} profile={profile} disabled={!configured} />
      {profile === "equipe" ? (
        <p className="auth-foot">Não existe cadastro público para servidores. O acesso é criado por um administrador autorizado e enviado por convite ao seu e-mail.</p>
      ) : (
        <p className="auth-foot">Ainda não tem conta? <Link className="link" href="/cadastro">Criar conta de cidadão</Link></p>
      )}
    </>
  );
}
