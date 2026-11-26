import type { Metadata } from "next";
import { PublicPage } from "@/components/layouts/public-page";
import { StateMessage } from "@/components/feedback/data-state";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Acesso não permitido" };

export default function DeniedPage() {
  return (
    <PublicPage title="Acesso não permitido">
      <StateMessage kind="unavailable" title="Sua conta não tem permissão para esta área"
        action={<div className="row"><ButtonLink href="/">Ir para o início</ButtonLink><ButtonLink href="/cidadao" variant="secondary">Portal do cidadão</ButtonLink></div>}>
        O portal de gestão é exclusivo para servidores com convite ativo e permissões atribuídas por um administrador. Se você acredita que deveria ter acesso, fale com o administrador da sua secretaria.
      </StateMessage>
    </PublicPage>
  );
}
