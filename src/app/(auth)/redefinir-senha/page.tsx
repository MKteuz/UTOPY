import type { Metadata } from "next";
import { NewPasswordForm } from "@/features/auth/forms";
import { AuthSetupNotice } from "@/features/auth/setup-notice";
import { isSupabaseConfigured } from "@/lib/env/public";

export const metadata: Metadata = { title: "Nova senha" };

export default function ResetPage() {
  const configured = isSupabaseConfigured();
  return (
    <>
      <div>
        <h1>Criar nova senha</h1>
        <p className="lead">Esta página funciona a partir do link enviado por e-mail.</p>
      </div>
      {!configured && <AuthSetupNotice />}
      <NewPasswordForm mode="reset" disabled={!configured} />
    </>
  );
}
