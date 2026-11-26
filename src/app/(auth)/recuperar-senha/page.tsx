import type { Metadata } from "next";
import Link from "next/link";
import { RecoverForm } from "@/features/auth/forms";
import { AuthSetupNotice } from "@/features/auth/setup-notice";
import { isSupabaseConfigured } from "@/lib/env/public";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function RecoverPage() {
  const configured = isSupabaseConfigured();
  return (
    <>
      <div>
        <h1>Recuperar senha</h1>
        <p className="lead">Informe o e-mail da sua conta. Se ela existir, você receberá um link para criar uma nova senha.</p>
      </div>
      {!configured && <AuthSetupNotice />}
      <RecoverForm disabled={!configured} />
      <p className="auth-foot"><Link className="link" href="/entrar">Voltar para entrar</Link></p>
    </>
  );
}
