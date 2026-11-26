import type { Metadata } from "next";
import { InstitutionalPage } from "@/components/layouts/institutional-page";

export const metadata: Metadata = { title: "Contato" };

export default function ContactPage() {
  return (
    <InstitutionalPage title="Contato" slug="contato" draft={false}>
      <h2>Atendimento oficial da prefeitura</h2>
      <p>O Utopy ainda não é um canal oficial. Para atendimento, protocolos, ouvidoria ou pedidos de informação com validade oficial, utilize os canais divulgados pela própria Prefeitura de São Lourenço da Serra.</p>
      <h2>Sobre o projeto</h2>
      <p>O canal de contato da equipe do projeto será publicado aqui quando for definido. Nenhum endereço, telefone ou e-mail é exibido antes de confirmado.</p>
    </InstitutionalPage>
  );
}
