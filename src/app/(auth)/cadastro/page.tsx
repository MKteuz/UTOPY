import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/features/auth/forms";
import { AuthSetupNotice } from "@/features/auth/setup-notice";
import { isSupabaseConfigured } from "@/lib/env/public";
import { getInstitutionalSettings } from "@/server/repositories/public-content";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignUpPage() {
  const configured = isSupabaseConfigured();
  const settings = await getInstitutionalSettings();
  return (
    <>
      <div>
        <h1>Criar conta de cidadão</h1>
        <p className="lead">Para abrir solicitações, apoiar propostas e receber avisos. Ler informações públicas não exige conta.</p>
      </div>
      {!configured && <AuthSetupNotice />}
      <SignUpForm disabled={!configured} requiresApproval={settings.state === "ok" && settings.data.citizen_requires_approval} />
      <p className="auth-foot">Já tem conta? <Link className="link" href="/entrar">Entrar</Link></p>
    </>
  );
}
