import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import { DemoRibbon, PortalShell, PublicHeader, PublicPage, StateMessage, Tag } from "./Shells";
import { store, useStore, type ScreenKey } from "../lib/store";
import { STATUS_FLOW } from "../story/chapters";

/*
 * Telas do Utopy reproduzidas com a estrutura e o CSS reais, refletindo a situação real
 * do banco em 27/11/2026: módulos implementados e sem registros publicados, nenhuma categoria
 * de atendimento ativada, mapa desativado, 7 temas de propostas cadastrados.
 * Conteúdo de exemplo aparece só nas telas marcadas com o selo "Demonstração".
 */

const MODULES: { icon: IconName; title: string; text: string }[] = [
  { icon: "inbox", title: "Serviços", text: "Categorias de solicitação disponíveis para abrir pelo portal." },
  { icon: "megaphone", title: "Avisos", text: "Comunicados públicos com fonte e data de publicação." },
  { icon: "crane", title: "Obras", text: "Andamento, etapas e documentos de obras com origem verificável." },
  { icon: "chart", title: "Transparência", text: "Documentos públicos e as fontes de dados de cada módulo." },
  { icon: "school", title: "Educação", text: "Escolas, calendário, matrícula e comunicados para famílias." },
  { icon: "health", title: "Saúde", text: "Unidades, serviços e horários confirmados. Sem dados clínicos." },
  { icon: "bus", title: "Transporte", text: "Linhas, horários e avisos de transporte público validados." },
  { icon: "map", title: "Mapa", text: "Obras e serviços com localização confirmada, com lista acessível." },
];

/** Igual ao PageIntro real (components/data-display). */
function Intro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return <div className="page-intro"><div><p className="eyebrow">{eyebrow}</p><h2 style={{ fontSize: "var(--text-2xl)" }}>{title}</h2>{children && <p>{children}</p>}</div></div>;
}

function ActionRow({ icon, title, description }: { icon: IconName; title: string; description?: string }) {
  return (
    <li>
      <a className="action-row">
        <span className="icon-circle"><Icon name={icon} /></span>
        <span><strong>{title}</strong>{description && <small>{description}</small>}</span>
        <Icon name="chevronRight" className="chev" />
      </a>
    </li>
  );
}

function Home() {
  return (
    <>
      <PublicHeader />
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <span className="status-chip"><span className="dot" />Projeto em preparação · ainda não é canal oficial da prefeitura</span>
            <h1>Sua cidade. <em>Sua voz.</em> Seu futuro.</h1>
            <p className="hero-lead">O Utopy reúne solicitações, acompanhamento, informação pública e participação em um só lugar — pensado para quem vive em São Lourenço da Serra e para quem trabalha na administração municipal.</p>
            <div className="hero-actions">
              <span className="btn btn-primary btn-lg">Conhecer os serviços <Icon name="arrow" /></span>
              <span className="btn btn-secondary btn-lg">Como funciona</span>
            </div>
          </div>
          <section className="panel panel-inverse hero-tasks">
            <div className="panel-head"><div>
              <h2 style={{ fontSize: "var(--text-xl)" }}>O que você pode fazer</h2>
              <p style={{ color: "var(--on-inverse-2)" }}>Com uma conta de cidadão. A leitura de informações públicas não exige cadastro.</p>
            </div></div>
            <ul className="action-list">
              <ActionRow icon="inbox" title="Abrir uma solicitação" description="Escolha o serviço e acompanhe pelo protocolo" />
              <ActionRow icon="pin" title="Relatar problema urbano" description="Com foto e localização opcionais" />
              <ActionRow icon="history" title="Acompanhar protocolos" description="Histórico, respostas e complementos" />
              <ActionRow icon="scale" title="Pedir acesso à informação" description="Fluxo próprio de LAI / e-SIC" />
              <ActionRow icon="calendar" title="Agendar atendimento" description="Quando houver agenda configurada" />
            </ul>
          </section>
        </div>
      </section>
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="section-head"><div>
            <p className="eyebrow">Informação pública</p>
            <h2>O que já está disponível</h2>
            <p>Cada módulo mostra a situação real da sua fonte. Nada é preenchido com exemplos: sem fonte verificada, o módulo aparece como não integrado.</p>
          </div></div>
          <ul className="module-grid" style={{ listStyle: "none" }}>
            {MODULES.map((m) => (
              <li key={m.title}>
                <a className="module-card">
                  <span className="icon-circle"><Icon name={m.icon} /></span>
                  <div><h3>{m.title}</h3><p>{m.text}</p></div>
                  <span className="row-between"><Tag>Sem registros</Tag><Icon name="arrow" size="sm" /></span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap grid-2">
          <div className="panel">
            <div className="panel-head"><div><h2>Avisos recentes</h2><p>Somente comunicados aprovados e publicados.</p></div><span className="btn btn-quiet btn-sm">Ver todos</span></div>
            <div className="state state-compact" data-kind="empty"><span className="state-icon"><Icon name="inbox" /></span><h3>Sem registros</h3><p>Ainda não há itens publicados aqui.</p></div>
          </div>
          <div className="panel panel-muted" data-highlight="status">
            <div className="panel-head"><div><h2>Situação do projeto</h2><p>Transparência sobre o que está conectado hoje.</p></div></div>
            <ul className="divider-list text-sm">
              <li className="row-between"><span>Canal oficial da prefeitura</span><Tag tone="warning">Não autorizado</Tag></li>
              <li className="row-between"><span>Banco de dados e contas</span><Tag tone="success">Conectado</Tag></li>
              <li className="row-between"><span>Fontes oficiais integradas</span><Tag>0</Tag></li>
              <li className="row-between"><span>Login gov.br</span><Tag>Não integrado</Tag></li>
            </ul>
            <p className="text-sm muted" style={{ marginTop: 14 }}>Até a autorização formal, solicitações registradas aqui não substituem os canais oficiais de atendimento do município.</p>
          </div>
        </div>
      </section>
    </>
  );
}

function Servicos() {
  return (
    <PublicPage title="Serviços" crumb="Serviços"
      lead="Catálogo das categorias de atendimento ativadas pela gestão. Cada categoria tem responsável e campos próprios; nenhuma é criada sem cadastro autorizado.">
      <section className="panel">
        <div className="panel-head"><div><h2>Solicitações e problemas urbanos</h2><p>Abra pelo portal do cidadão e acompanhe pelo número de protocolo.</p></div></div>
        <StateMessage kind="empty">Nenhuma categoria de atendimento foi ativada até agora. Quando a gestão cadastrar e ativar os serviços, eles aparecerão aqui.</StateMessage>
      </section>
      <div className="grid-2-even">
        <section className="panel">
          <div className="panel-head"><div><h2>Agendamento</h2><p>Serviços com agenda configurada por servidores autorizados.</p></div></div>
          <StateMessage kind="empty">Agendamento indisponível no momento: nenhuma agenda foi configurada.</StateMessage>
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2>Outros canais no Utopy</h2><p>Processos separados, com regras próprias.</p></div></div>
          <ul className="action-list">
            <ActionRow icon="scale" title="Acesso à informação (LAI / e-SIC)" description="Pedido de informação pública" />
            <ActionRow icon="bulb" title="Propostas da comunidade" description="Ideias para a cidade, com apoio e comentários" />
          </ul>
        </section>
      </div>
    </PublicPage>
  );
}

function CitizenHome() {
  const stats: [IconName, string][] = [["inbox", "Solicitações em aberto"], ["alert", "Aguardando sua resposta"], ["bell", "Avisos não lidos"], ["calendar", "Próximos agendamentos"]];
  return (
    <PortalShell active="Visão geral" bottom="Início">
      <Intro eyebrow={"Visão geral"} title={"Olá"}>Suas solicitações, avisos e agendamentos em um só lugar.</Intro>
      <div className="stats">
        {stats.map(([icon, label]) => (
          <a key={label} className="stat"><span className="icon-circle"><Icon name={icon} /></span><span className="stat-value" data-state="ok">0</span><span className="stat-label">{label}</span></a>
        ))}
      </div>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <section className="panel">
          <div className="panel-head"><div><h2>Solicitações recentes</h2></div><span className="btn btn-quiet btn-sm">Ver todas</span></div>
          <div className="state" data-kind="empty"><span className="state-icon"><Icon name="inbox" /></span><h3>Sem registros</h3>
            <p>Você ainda não abriu solicitações. Quando abrir, elas aparecem aqui com a situação atualizada.</p><span className="btn btn-primary btn-sm">Abrir solicitação</span></div>
        </section>
        <section className="panel panel-inverse">
          <div className="panel-head"><div><h2>Atalhos</h2></div></div>
          <ul className="action-list">
            <ActionRow icon="plus" title="Abrir solicitação" />
            <ActionRow icon="pin" title="Relatar problema urbano" />
            <ActionRow icon="scale" title="Pedir acesso à informação" />
            <ActionRow icon="school" title="Educação" />
          </ul>
        </section>
      </div>
    </PortalShell>
  );
}

const STEPS = ["Serviço", "Detalhes", "Local e anexos", "Revisão"];

function Wizard({ step }: { step: number | "sent" }) {
  const n = step === "sent" ? 4 : step;
  return (
    <PortalShell active="Protocolos" bottom="Abrir">
      <DemoRibbon />
      <Intro eyebrow={"Solicitação de serviço"} title={"Nova solicitação"}>Escolha o tipo certo: cada um tem responsáveis e regras próprias. Revise tudo antes de enviar.</Intro>
      <section className="panel stack">
        <ol className="steps">
          {STEPS.map((s, i) => <li key={s} aria-current={i === n ? "step" : undefined} data-done={i < n ? "true" : undefined}>{s}</li>)}
        </ol>
        {n === 0 && (
          <div className="stack-sm">
            <h2 style={{ fontSize: "var(--text-xl)" }}>Solicitação de serviço: escolha o serviço</h2>
            <div className="segmented"><button aria-checked="true">Solicitação de serviço</button><button>Problema urbano</button><button>Infraestrutura escolar</button></div>
            <ul className="action-list">
              <ActionRow icon="inbox" title="Categoria de exemplo" description="As categorias reais são cadastradas e ativadas pela gestão" />
              <ActionRow icon="tool" title="Outra categoria de exemplo" description="Cada uma com responsável e campos próprios" />
            </ul>
          </div>
        )}
        {n === 1 && (
          <div className="stack">
            <h2 style={{ fontSize: "var(--text-xl)" }}>Conte o que acontece</h2>
            <div className="field"><label className="label">Título</label><div className="input x-typed">Lâmpada apagada na rua de exemplo</div><p className="field-hint">34/120 · Resuma em uma frase.</p></div>
            <div className="field"><label className="label">Descrição</label><div className="textarea x-typed" style={{ minHeight: 96 }}>Desde segunda-feira o poste em frente ao número 120 está apagado à noite.</div>
              <p className="field-hint">O que acontece, desde quando e o que você espera. Não inclua dados de saúde ou de terceiros.</p></div>
          </div>
        )}
        {n === 2 && (
          <div className="stack">
            <h2 style={{ fontSize: "var(--text-xl)" }}>Local e anexos</h2>
            <div className="segmented"><button>Sem localização</button><button aria-checked="true">Aproximada</button><button>Exata</button></div>
            <div className="field"><label className="label">Onde fica</label><div className="input">Rua de exemplo, em frente ao nº 120</div>
              <p className="field-hint">A localização fica visível só para você e para a equipe responsável.</p></div>
            <div className="state state-compact" data-kind="not_configured"><span className="state-icon"><Icon name="paperclip" /></span><h3>Foto (opcional)</h3><p>Anexe imagens do problema, se quiser.</p></div>
          </div>
        )}
        {n === 3 && (
          <div className="stack">
            <h2 style={{ fontSize: "var(--text-xl)" }}>Revise antes de enviar</h2>
            <ul className="divider-list text-sm">
              <li className="row-between"><span className="muted">Tipo</span><strong>Solicitação de serviço</strong></li>
              <li className="row-between"><span className="muted">Título</span><strong>Lâmpada apagada na rua de exemplo</strong></li>
              <li className="row-between"><span className="muted">Localização</span><strong>Aproximada</strong></li>
              <li className="row-between"><span className="muted">Anexos</span><strong>Nenhum</strong></li>
            </ul>
          </div>
        )}
        {n === 4 && (
          <div className="stack">
            <div className="alert alert-success"><Icon name="check" /><div><strong>Solicitação enviada</strong><br />O protocolo foi gerado porque o registro foi gravado no banco.</div></div>
            <div className="panel panel-muted"><p className="eyebrow">Número de protocolo</p><p className="x-protocol">DEMO-0000</p><p className="text-sm muted">Exemplo ilustrativo — nenhum protocolo real foi criado.</p></div>
          </div>
        )}
        <div className="row-between">
          {n > 0 && n < 4 ? <span className="btn btn-quiet"><Icon name="back" />Voltar</span> : <span />}
          {n < 3 && <span className="btn btn-primary">Continuar <Icon name="arrow" /></span>}
          {n === 3 && <span className="btn btn-primary"><Icon name="check" />Enviar solicitação</span>}
          {n === 4 && <span className="btn btn-primary">Acompanhar protocolo <Icon name="arrow" /></span>}
        </div>
      </section>
    </PortalShell>
  );
}

const EVENT_BY_STATUS = ["Rascunho criado", "Solicitação enviada", "Situação atualizada: em triagem", "Responsável definido · em andamento",
  "A equipe pediu um complemento", "Resposta da equipe · resolvida", "Encerrada"];

function Protocol() {
  const idx = useStore((s) => (s.chapter === 4 ? s.shown : 3));
  const st = STATUS_FLOW[idx];
  return (
    <PortalShell active="Protocolos" bottom="Protocolos">
      <DemoRibbon />
      <Intro eyebrow={"Protocolo DEMO-0000"} title={"Lâmpada apagada na rua de exemplo"}>Solicitação de serviço · histórico completo abaixo</Intro>
      <div className="row" style={{ marginBottom: 16 }}><Tag tone={st.tone}>{st.label}</Tag><Tag plain>Prazo: não definido pelo município</Tag></div>
      <div className="grid-2">
        <section className="panel">
          <div className="panel-head"><div><h2>Histórico</h2><p>Cada mudança de situação fica registrada.</p></div></div>
          <ol className="timeline">
            {EVENT_BY_STATUS.slice(0, idx + 1).map((e, i) => (
              <li key={e} data-current={i === idx ? "true" : undefined}>
                <span className="node" />
                <div><strong className="text-sm">{e}</strong><time>Etapa {i + 1} de 7</time></div>
              </li>
            ))}
          </ol>
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2>Mensagens</h2></div></div>
          {idx === 4 ? (
            <div className="alert alert-warning"><Icon name="alert" /><div><strong>Aguardando você</strong><br />Envie o complemento pedido pela equipe pelo próprio protocolo.</div></div>
          ) : <p className="text-sm muted">Respostas da equipe e seus complementos aparecem aqui.</p>}
        </section>
      </div>
    </PortalShell>
  );
}

const PUBLIC_MODULES: Record<string, { title: string; lead: string; empty: string; kind?: "empty" | "not_configured"; stateTitle?: string }> = {
  avisos: { title: "Avisos", lead: "Comunicados revisados e aprovados por uma pessoa diferente de quem escreveu. Cada aviso mostra fonte e data.", empty: "Ainda não há itens publicados aqui." },
  obras: { title: "Obras", lead: "Somente obras cadastradas com fonte verificável. O percentual de andamento aparece apenas quando há critério e origem informados.", empty: "Nenhuma obra publicada. Obras só aparecem aqui após cadastro com fonte e revisão." },
  transparencia: { title: "Transparência", lead: "Documentos públicos aprovados e a origem dos dados de cada módulo. Indicadores financeiros só serão exibidos quando houver fonte oficial integrada.", empty: "Nenhum documento público foi publicado até agora." },
  educacao: { title: "Educação", lead: "Calendário escolar, escolas, matrícula, transporte e alimentação escolar — publicados pela Secretaria de Educação e pelas escolas, sempre com fonte. Nenhum dado individual de estudantes.", empty: "Ainda não há itens publicados aqui." },
  saude: { title: "Saúde", lead: "Unidades, serviços e horários de funcionamento confirmados, com fonte e data de verificação.", empty: "Ainda não há itens publicados aqui." },
  transporte: { title: "Transporte", lead: "Linhas, horários e avisos de transporte público, publicados apenas após validação da fonte.", empty: "Ainda não há itens publicados aqui." },
  mapa: { title: "Mapa", lead: "Pontos públicos com localização confirmada. Localização de cidadãos nunca é exibida.", empty: "A base cartográfica oficial e as condições de uso (licença e atribuição) ainda não foram definidas.", kind: "not_configured", stateTitle: "Mapa interativo desativado" },
};

function ModulePage({ k }: { k: string }) {
  const m = PUBLIC_MODULES[k];
  return (
    <PublicPage title={m.title} crumb={m.title} lead={m.lead}>
      <section className="panel">
        <StateMessage kind={m.kind ?? "empty"} title={m.stateTitle}>{m.empty}</StateMessage>
      </section>
      {k === "transparencia" && (
        <section className="panel">
          <div className="panel-head"><div><h2>Fontes de dados</h2><p>A origem de cada módulo.</p></div></div>
          <StateMessage kind="not_configured">Nenhuma fonte de dados foi registrada. Os módulos permanecem como “não integrados”.</StateMessage>
        </section>
      )}
    </PublicPage>
  );
}

const TOPICS = ["Cultura", "Educação", "Infraestrutura", "Meio ambiente", "Mobilidade", "Saúde", "Segurança urbana"];

function Participacao() {
  return (
    <PublicPage title="Propostas da comunidade" crumb="Participação"
      lead="Ideias publicadas por cidadãos, com apoios e comentários moderados. Proposta não é protocolo: para pedir um serviço, use Serviços.">
      <div className="row-between">
        <div className="segmented"><a aria-current="page">Recentes</a><a>Mais apoiadas</a></div>
        <span className="btn btn-primary"><Icon name="plus" />Nova proposta</span>
      </div>
      <div className="choice-grid">{TOPICS.map((t) => <label key={t} className="choice"><span>{t}</span></label>)}</div>
      <section className="panel">
        <StateMessage kind="empty">Nenhuma proposta publicada até agora. Seja a primeira pessoa a sugerir uma ideia para a cidade.</StateMessage>
      </section>
    </PublicPage>
  );
}

function Proposta() {
  const supported = useStore((s) => s.demoSupported);
  return (
    <PortalShell active="Participação" bottom="Início">
      <DemoRibbon />
      <Intro eyebrow={"Mobilidade"} title={"Mais bicicletários perto das escolas"}>Proposta de exemplo · {supported ? 13 : 12} apoios</Intro>
      <section className="panel stack">
        <p>Instalar bicicletários cobertos na entrada das escolas municipais, para incentivar quem vai pedalando.</p>
        <div className="row">
          <button type="button" tabIndex={-1} className={`btn ${supported ? "btn-secondary" : "btn-primary"} x-support`} data-supported={supported}
            onClick={() => store.set({ demoSupported: !store.get().demoSupported })}>
            <Icon name="heart" />{supported ? "Apoiada" : "Apoiar"}
          </button>
          <span className="row text-sm muted" style={{ gap: 6 }}><Icon name="message" size="sm" />2 comentários</span>
        </div>
      </section>
      <section className="panel stack">
        <h2 style={{ fontSize: "var(--text-xl)" }}>Comentários</h2>
        <div className="x-comment"><strong className="text-sm">Pessoa de exemplo</strong><p className="text-sm">Na minha escola já falta lugar para prender as bicicletas.</p></div>
        <div className="x-comment"><strong className="text-sm">Outra pessoa de exemplo</strong><p className="text-sm">Apoio! Poderia incluir as unidades de saúde também.</p></div>
        <div className="field"><label className="label">Seu comentário</label><div className="textarea" style={{ minHeight: 70 }} /><p className="field-hint">Seja respeitoso. Não publique dados pessoais.</p></div>
      </section>
    </PortalShell>
  );
}

export function ScreenContent({ k }: { k: ScreenKey }): ReactNode {
  switch (k) {
    case "home": case "home-status": return <Home />;
    case "servicos": return <Servicos />;
    case "cidadao": return <CitizenHome />;
    case "wizard-0": return <Wizard step={0} />;
    case "wizard-1": return <Wizard step={1} />;
    case "wizard-2": return <Wizard step={2} />;
    case "wizard-3": return <Wizard step={3} />;
    case "wizard-sent": return <Wizard step="sent" />;
    case "protocolo": return <Protocol />;
    case "participacao": return <Participacao />;
    case "proposta": return <Proposta />;
    default: return <ModulePage k={k} />;
  }
}
