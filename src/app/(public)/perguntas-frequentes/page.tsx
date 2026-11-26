import type { Metadata } from "next";
import { PublicPage } from "@/components/layouts/public-page";

export const metadata: Metadata = { title: "Perguntas frequentes" };

const FAQ = [
  ["O Utopy é da prefeitura?", "Ainda não. É um projeto preparado para ser apresentado ao município. A situação aparece sempre no rodapé e na página inicial."],
  ["Preciso de conta para ver informações?", "Não. Avisos, obras, educação, transparência e propostas podem ser lidos sem cadastro."],
  ["Quando recebo um número de protocolo?", "Somente quando o registro é efetivamente gravado. Rascunhos não têm número."],
  ["Minha localização fica pública?", "Não. Localização é opcional, você escolhe se é exata ou aproximada, e ela nunca aparece publicamente por padrão."],
  ["Qual a diferença entre proposta e solicitação?", "Proposta é uma ideia coletiva, pública, que recebe apoios. Solicitação é um pedido de serviço, privado, que gera protocolo."],
  ["Servidores podem se cadastrar?", "Não. Contas de servidores são criadas por convite de um administrador autorizado, com permissões limitadas à sua área."],
  ["Existe login pelo gov.br?", "Ainda não. É uma integração possível no futuro, que depende de autorização e requisitos oficiais."],
];

export default function FaqPage() {
  return (
    <PublicPage title="Perguntas frequentes" crumbs={[{ href: "/perguntas-frequentes", label: "Perguntas frequentes" }]}>
      <section className="panel">
        <div className="divider-list">
          {FAQ.map(([q, a]) => (
            <details key={q} style={{ padding: "14px 0", borderTop: "1px solid var(--border)" }}>
              <summary style={{ cursor: "pointer", color: "var(--text-primary)", fontWeight: 600, minHeight: 32 }}>{q}</summary>
              <p className="text-sm" style={{ marginTop: 8 }}>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </PublicPage>
  );
}
