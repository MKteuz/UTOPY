import type { Metadata } from "next";
import { InstitutionalPage } from "@/components/layouts/institutional-page";

export const metadata: Metadata = { title: "Privacidade" };

export default function PrivacyPage() {
  return (
    <InstitutionalPage title="Privacidade" slug="privacidade">
      <h2>Dados tratados pela plataforma</h2>
      <ul>
        <li><strong>Conta:</strong> nome, e-mail e senha (a senha é guardada pelo provedor de autenticação em formato irreversível).</li>
        <li><strong>Perfil opcional:</strong> nome de exibição, telefone e bairro.</li>
        <li><strong>Solicitações:</strong> descrição, anexos e localização — esta somente se você escolher informar, indicando se é exata ou aproximada.</li>
        <li><strong>Participação:</strong> propostas e comentários são públicos com seu nome de exibição; e-mail e telefone nunca são exibidos.</li>
      </ul>
      <h2>O que não coletamos</h2>
      <ul>
        <li>Dados clínicos ou de saúde.</li>
        <li>Dados individualizados de estudantes (notas, faltas, ocorrências, rotas).</li>
        <li>Rastreamento publicitário. Cookies são usados apenas para manter sua sessão.</li>
      </ul>
      <h2>Quem acessa</h2>
      <p>Cada servidor acessa somente os registros da sua secretaria, departamento ou escola. Anotações internas não são visíveis ao cidadão. Ações administrativas ficam registradas em trilha de auditoria.</p>
      <h2>Pendências de definição</h2>
      <p>Controlador e encarregado (DPO), base legal de cada tratamento, prazos de retenção e procedimento para exercício de direitos do titular serão definidos com o município — veja docs/pending-decisions.md no repositório do projeto.</p>
    </InstitutionalPage>
  );
}
