import type { Metadata } from "next";
import { NewPasswordForm } from "@/features/auth/forms";
import { AuthSetupNotice } from "@/features/auth/setup-notice";
import { isSupabaseConfigured } from "@/lib/env/public";

export const metadata: Metadata = { title: "Ativar acesso de servidor" };

export default function InvitePage() {
  const configured = isSupabaseConfigured();
  return (
    <>
      <div>
        <h1>Ativar acesso da equipe</h1>
        <p className="lead">Você foi convidado por um administrador. Defina sua senha para ativar o acesso. Suas permissões são atribuídas pela administração e aparecem no portal de gestão.</p>
      </div>
      {!configured && <AuthSetupNotice />}
      <NewPasswordForm mode="invite" disabled={!configured} />
    </>
  );
}
