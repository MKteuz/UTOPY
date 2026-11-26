import type { Metadata } from "next";
import { InstitutionalPage } from "@/components/layouts/institutional-page";

export const metadata: Metadata = { title: "Acessibilidade" };

export default function AccessibilityPage() {
  return (
    <InstitutionalPage title="Acessibilidade" slug="acessibilidade" draft={false}>
      <p>O Utopy adota as WCAG 2.2 nível AA como referência.</p>
      <h2>O que já foi feito</h2>
      <ul>
        <li>Navegação completa por teclado, com foco sempre visível e atalho “Pular para o conteúdo”.</li>
        <li>Campos com rótulo visível, ajuda e mensagens de erro associadas.</li>
        <li>Tema claro e escuro, ambos verificados quanto ao contraste.</li>
        <li>Status nunca indicados apenas por cor: há sempre texto.</li>
        <li>Mapa com lista equivalente; tabelas que se reorganizam no celular.</li>
        <li>Animações reduzidas quando o sistema pede menos movimento.</li>
      </ul>
      <h2>Limitações conhecidas</h2>
      <p>A verificação automatizada não substitui testes com pessoas usuárias de tecnologias assistivas, que ainda precisam ser realizados.</p>
    </InstitutionalPage>
  );
}
