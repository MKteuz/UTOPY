import type { Metadata } from "next";
import { InstitutionalPage } from "@/components/layouts/institutional-page";

export const metadata: Metadata = { title: "Termos de uso" };

export default function TermsPage() {
  return (
    <InstitutionalPage title="Termos de uso" slug="termos">
      <h2>Natureza do serviço</h2>
      <p>O Utopy é um projeto em preparação. Enquanto não houver autorização formal do município, registros feitos aqui não substituem protocolos nos canais oficiais e não geram obrigação de resposta da administração.</p>
      <h2>Regras da comunidade</h2>
      <ul>
        <li>Não publique dados pessoais seus ou de terceiros (endereço, telefone, documentos).</li>
        <li>Discurso ofensivo, discriminatório ou spam será ocultado pela moderação, com justificativa registrada.</li>
        <li>Propostas tratam de assuntos coletivos; casos individuais devem ser registrados como solicitação.</li>
      </ul>
      <h2>Contas</h2>
      <p>Contas de cidadão são pessoais. Contas de servidores são criadas exclusivamente por convite de administrador autorizado e podem ser bloqueadas ou revogadas.</p>
    </InstitutionalPage>
  );
}
