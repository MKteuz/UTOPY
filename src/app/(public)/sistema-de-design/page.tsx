import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicPage } from "@/components/layouts/public-page";
import { ActionRow, DataTable, Panel, StatTile, TimelineList } from "@/components/data-display";
import { StateMessage } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { Checkbox, SelectField, TextArea, TextField, Toggle } from "@/components/ui/field";
import { Icon, type IconName } from "@/components/ui/icon";
import { Tag } from "@/components/ui/tag";
import { publicEnv } from "@/lib/env/public";

export const metadata: Metadata = { title: "Sistema de design" };

const ICONS: IconName[] = ["home", "inbox", "pin", "calendar", "scale", "bulb", "poll", "school", "health", "bus", "map", "bell", "user", "users", "shield", "key", "history", "chart", "settings", "megaphone", "folder", "crane", "flag", "doc"];

/**
 * Referência viva dos componentes. Todos os textos abaixo são rótulos de interface
 * — nenhum é apresentado como registro municipal. Desligada em produção por padrão.
 */
export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production" && publicEnv.NEXT_PUBLIC_ENABLE_DESIGN_SYSTEM !== "true") notFound();
  return (
    <PublicPage title="Sistema de design" lead="Tokens, controles e estados do Utopy. Alterne o tema no topo da página para conferir os dois modos.">
      <div className="grid-2-even">
        <Panel title="Botões" description="Primário, secundário, contorno, discreto, destrutivo e carregando.">
          <div className="stack">
            <div className="row"><Button>Primário</Button><Button variant="secondary">Secundário</Button><Button variant="outline">Contorno</Button><Button variant="quiet">Discreto</Button></div>
            <div className="row"><Button variant="danger">Excluir</Button><Button loading>Salvando</Button><Button disabled>Desabilitado</Button><Button size="sm" icon="plus">Pequeno</Button></div>
            <div className="row"><button className="icon-btn icon-btn-filled" type="button" aria-label="Avisos"><Icon name="bell" /></button><a className="link" href="#">Link textual</a></div>
          </div>
        </Panel>
        <Panel title="Abas, tags e estados" description="Status sempre com texto, nunca só cor.">
          <div className="stack">
            <nav className="segmented" aria-label="Exemplo de abas"><a href="#" aria-current="page">Dia</a><a href="#">Semana</a><a href="#">Mês</a></nav>
            <div className="row"><Tag>Neutro</Tag><Tag tone="info">Em triagem</Tag><Tag tone="accent">Em andamento</Tag><Tag tone="warning">Aguardando você</Tag><Tag tone="success">Resolvida</Tag><Tag tone="danger">Não atendida</Tag></div>
            <ol className="steps"><li data-done="true">Serviço</li><li aria-current="step">Detalhes</li><li>Revisão</li></ol>
          </div>
        </Panel>
        <Panel title="Campos">
          <form className="stack" action="#">
            <TextField id="ds-a" name="a" label="Nome" hint="Ajuda contextual abaixo do campo." optional />
            <TextField id="ds-b" name="b" label="E-mail" error="Digite um e-mail válido." optional />
            <SelectField id="ds-c" name="c" label="Categoria" placeholder="Selecione" options={[{ value: "1", label: "Opção" }]} optional />
            <TextArea id="ds-d" name="d" label="Descrição" rows={3} optional />
            <Checkbox name="e">Caixa de seleção</Checkbox>
            <Toggle name="f" label="Alternador" description="Para preferências que valem na hora." defaultChecked />
          </form>
        </Panel>
        <Panel title="Feedback">
          <div className="stack">
            <Alert tone="success">Operação concluída.</Alert>
            <Alert tone="warning">Atenção a uma condição.</Alert>
            <StateMessage kind="empty" compact>Consulta válida, nenhum item.</StateMessage>
            <StateMessage kind="not_configured" compact>Fonte ainda não conectada.</StateMessage>
            <StateMessage kind="error" compact>A consulta falhou.</StateMessage>
            <span className="skeleton" style={{ height: 14, width: "60%" }} />
          </div>
        </Panel>
      </div>
      <div className="stats">
        <StatTile icon="inbox" label="Indicador com zero real" result={{ state: "ok", data: 0 }} />
        <StatTile icon="plug" label="Indicador sem fonte" result={{ state: "not_configured" }} />
        <StatTile icon="alert" label="Indicador com erro" result={{ state: "error", message: "x" }} />
      </div>
      <div className="grid-2-even">
        <Panel title="Lista de ações" tone="inverse"><ul className="action-list"><ActionRow href="#" icon="plus" title="Ação principal" description="Descrição curta" /><ActionRow href="#" icon="calendar" title="Outra ação" /></ul></Panel>
        <Panel title="Linha do tempo"><TimelineList items={[{ id: 1, title: "Etapa concluída", time: "rótulo de data" }, { id: 2, title: "Etapa atual", time: "rótulo de data", current: true }]} /></Panel>
      </div>
      <Panel title="Tabela (vira cartões no celular)">
        <DataTable caption="Exemplo" rowKey={(r) => r.a} rows={[{ a: "Coluna A", b: "Coluna B", c: "Coluna C" }]} columns={[{ key: "a", header: "Título", cell: (r) => r.a }, { key: "b", header: "Tipo", cell: (r) => r.b }, { key: "c", header: "Situação", cell: (r) => r.c }]} />
      </Panel>
      <Panel title="Ícones" description="Família única, traço 1.5.">
        <div className="row">{ICONS.map((n) => <span key={n} className="icon-circle" title={n}><Icon name={n} /></span>)}</div>
      </Panel>
    </PublicPage>
  );
}
