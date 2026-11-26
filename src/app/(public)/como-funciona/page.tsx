import type { Metadata } from "next";
import { PublicPage } from "@/components/layouts/public-page";
import { DataTable } from "@/components/data-display";

export const metadata: Metadata = { title: "Como funciona" };

const FLOWS = [
  { id: "sol", name: "Solicitação de serviço", what: "Pedir um serviço municipal de uma categoria ativada.", visibility: "Privada: você e a equipe responsável.", result: "Protocolo com histórico e respostas." },
  { id: "urb", name: "Problema urbano", what: "Relatar um problema na cidade, com foto e local opcionais.", visibility: "Privada por padrão. Você escolhe se a descrição (sem dados pessoais) pode ser pública.", result: "Protocolo com histórico." },
  { id: "lai", name: "Acesso à informação (LAI / e-SIC)", what: "Pedir uma informação pública.", visibility: "Seus dados ficam restritos à equipe de LAI.", result: "Número próprio (LAI-…) e resposta registrada." },
  { id: "ouv", name: "Ouvidoria", what: "Reclamação, denúncia, sugestão ou elogio.", visibility: "Restrita à ouvidoria.", result: "Número próprio (OUV-…)." },
  { id: "pro", name: "Proposta da comunidade", what: "Sugerir uma melhoria e reunir apoios.", visibility: "Pública, com seu nome de exibição.", result: "Apoios, comentários e eventual resposta da administração." },
  { id: "age", name: "Agendamento", what: "Reservar horário em serviço com agenda configurada.", visibility: "Privada.", result: "Reserva confirmada, reagendável e cancelável conforme regras publicadas." },
];

const STATES = [
  ["Rascunho", "Ainda não enviado. Só você vê. Não tem número de protocolo."],
  ["Enviada", "Gravada no banco e com número gerado. Aguarda triagem."],
  ["Em triagem", "A equipe verifica a categoria, o departamento e a prioridade."],
  ["Em andamento", "O departamento responsável está tratando."],
  ["Aguardando você", "A equipe pediu um complemento. Você responde no próprio protocolo."],
  ["Resolvida", "A equipe registrou a solução. Pode ser reaberta se necessário."],
  ["Encerrada / Não atendida / Cancelada", "Situações finais, sempre com justificativa no histórico."],
];

export default function HowItWorksPage() {
  return (
    <PublicPage title="Como funciona" crumbs={[{ href: "/como-funciona", label: "Como funciona" }]}
      lead="Cada tipo de pedido tem regras, responsáveis e visibilidade próprios. Prazos e prioridades oficiais serão publicados somente após definição pelo município.">
      <section className="panel" aria-labelledby="flows">
        <div className="panel-head"><h2 id="flows">Tipos de pedido</h2></div>
        <DataTable caption="Tipos de pedido" rowKey={(r) => r.id} rows={FLOWS} columns={[
          { key: "n", header: "Tipo", cell: (r) => <strong>{r.name}</strong> },
          { key: "w", header: "Para quê", cell: (r) => r.what },
          { key: "v", header: "Quem vê", cell: (r) => r.visibility },
          { key: "r", header: "O que você recebe", cell: (r) => r.result },
        ]} />
      </section>
      <div className="grid-2">
        <section className="panel" aria-labelledby="states">
          <div className="panel-head"><h2 id="states">Situações de um protocolo</h2></div>
          <ul className="divider-list">{STATES.map(([t, d]) => (<li key={t}><strong>{t}</strong><p className="text-sm muted">{d}</p></li>))}</ul>
        </section>
        <section className="panel panel-muted prose" aria-labelledby="limits">
          <h2 id="limits">O que ainda depende do município</h2>
          <ul>
            <li>Autorização para o Utopy funcionar como canal oficial.</li>
            <li>Prazos de resposta, prioridades e regras de escalonamento.</li>
            <li>Procedimentos oficiais de ouvidoria e de LAI / e-SIC.</li>
            <li>Quais serviços terão agendamento e com quais regras de cancelamento.</li>
          </ul>
          <p className="text-sm">Até lá, o Utopy não promete prazos nem afirma recebimento oficial.</p>
        </section>
      </div>
    </PublicPage>
  );
}
