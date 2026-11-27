import type { CSSProperties, ReactNode } from "react";
import { CHAPTERS, FLOW_STEPS, INFO_MODULES, STARTS, STATUS_FLOW, TOTAL } from "../story/chapters";
import { registerBillboard, sectionEls } from "../scene/registry";
import { store, useStore, type AppState } from "../lib/store";
import { Icon, type IconName } from "../ux/icon";
import { ui } from "../hud/audio";

export const PLATFORM_URL = "https://utopy.vercel.app/";

/** Rótulos de honestidade usados em toda a apresentação. */
export type Honesty = "disponivel" | "preparacao" | "nao-integrado" | "demo";
const HONESTY: Record<Honesty, string> = { disponivel: "Disponível", preparacao: "Em preparação", "nao-integrado": "Não integrado", demo: "Demonstração" };
export function Badge({ k, children }: { k: Honesty; children?: ReactNode }) {
  return <span className={`badge badge-${k}`}><i />{children ?? HONESTY[k]}</span>;
}

/** Texto cinético: cada palavra acende conforme o progresso do capítulo (--p). */
function Words({ text, from = 0, to = 0.4, className }: { text: string; from?: number; to?: number; className?: string }) {
  const words = text.split(" ");
  return (
    <span className={`words ${className ?? ""}`} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden="true" className="w" style={{ "--a": from + ((to - from) * i) / words.length, "--b": from + ((to - from) * (i + 1.6)) / words.length } as CSSProperties}>{w} </span>
      ))}
    </span>
  );
}

export function scrollToChapter(i: number) {
  const top = (STARTS[Math.max(0, Math.min(CHAPTERS.length - 1, i))] + (i === 0 ? 0 : 0.05)) * window.innerHeight;
  window.scrollTo({ top, behavior: store.get().reducedMotion ? "auto" : "smooth" });
}

function Section({ i, side = "left", children, wide }: { i: number; side?: "left" | "right" | "center"; children: ReactNode; wide?: boolean }) {
  const c = CHAPTERS[i];
  return (
    <section
      id={c.id}
      className={`chapter side-${side}${wide ? " wide" : ""}`}
      ref={(el) => { sectionEls[i] = el; }}
      style={{ top: `${STARTS[i] * 100}vh`, height: `${(c.len + (i === CHAPTERS.length - 1 ? 1 : 0)) * 100}vh` }}
      aria-labelledby={`${c.id}-t`}
    >
      <div className="pin">
        <div className="copy">
          <p className="kicker"><span>{c.num}</span>{c.title}</p>
          {children}
        </div>
      </div>
    </section>
  );
}

const set = (p: Partial<AppState>) => { ui("tap"); store.set(p); };

// ── 01 ───────────────────────────────────────────────────────────────
function Intro() {
  return (
    <Section i={0} side="center">
      <h1 id="introducao-t" className="mega" aria-label="Utopy">
        {"UTOPY".split("").map((l, k) => <span key={k} style={{ "--k": k } as CSSProperties}>{l}</span>)}
      </h1>
      <p className="lead intro-lead">Sua cidade. Sua voz. Seu futuro.</p>
      <p className="sub">Uma apresentação interativa da plataforma — role para explorar.</p>
      <div className="row-c">
        <button className="cta" onClick={() => { ui("start"); scrollToChapter(1); }}>Iniciar experiência <Icon name="arrow" /></button>
      </div>
      <p className="fine"><Badge k="preparacao">Projeto em preparação</Badge> ainda não é canal oficial da prefeitura</p>
      <div className="scroll-cue" aria-hidden="true"><span /></div>
    </Section>
  );
}

// ── 02 ───────────────────────────────────────────────────────────────
const GROUPS: { icon: IconName; title: string; text: string; k: Honesty; note?: string }[] = [
  { icon: "inbox", title: "Serviços e solicitações", text: "Pedidos, problemas urbanos e agendamentos em um fluxo guiado.", k: "disponivel", note: "Categorias ainda não ativadas" },
  { icon: "history", title: "Protocolos", text: "Número, histórico e respostas de cada solicitação.", k: "disponivel" },
  { icon: "megaphone", title: "Informação pública", text: "Avisos, obras, educação, saúde e transporte, sempre com fonte.", k: "disponivel", note: "Sem registros publicados" },
  { icon: "bulb", title: "Participação", text: "Propostas, apoios, comentários moderados e enquetes.", k: "disponivel" },
  { icon: "scale", title: "Transparência e LAI", text: "Documentos públicos, origem dos dados e pedidos de acesso à informação.", k: "disponivel" },
  { icon: "shield", title: "Gestão municipal", text: "Atendimento, equipes, permissões e auditoria para servidores.", k: "disponivel" },
];

function WhatIs() {
  return (
    <Section i={1} side="center" wide>
      <h2 id="o-que-e-t" className="h-xl"><Words text="Uma plataforma para a cidade conversar com quem vive nela." from={0.02} to={0.3} /></h2>
      <p className="sub reveal" style={{ "--a": 0.28 } as CSSProperties}>Serviços, acompanhamento, informação pública e participação — no mesmo lugar, para o cidadão e para a administração municipal.</p>
      <div className="cards-host">
        {GROUPS.map((g, k) => (
          <article key={g.title} className="bb card" ref={(el) => registerBillboard(`card-${k}`, el)}>
            <span className="bb-ico"><Icon name={g.icon} /></span>
            <h3>{g.title}</h3>
            <p>{g.text}</p>
            <div className="bb-foot"><Badge k={g.k} />{g.note && <small>{g.note}</small>}</div>
          </article>
        ))}
      </div>
    </Section>
  );
}

// ── 03 ───────────────────────────────────────────────────────────────
function Experience() {
  const view = useStore((s) => s.view);
  const opts: { v: AppState["view"]; label: string; icon: IconName }[] = [
    { v: "desktop", label: "Desktop", icon: "layers" }, { v: "mobile", label: "Mobile", icon: "user" }, { v: "compare", label: "Comparação", icon: "list" },
  ];
  return (
    <Section i={2} side="left">
      <h2 id="experiencia-t" className="h-lg"><Words text="A mesma Utopy, do notebook ao celular." to={0.25} /></h2>
      <p className="sub">Layout responsivo de verdade: menu lateral no desktop, navegação inferior no celular, a mesma informação nos dois.</p>
      <div className="seg" role="group" aria-label="Escolher visualização">
        {opts.map((o) => (
          <button key={o.v} aria-pressed={view === o.v} onClick={() => set({ view: view === o.v ? "auto" : o.v })}><Icon name={o.icon} size="sm" />{o.label}</button>
        ))}
      </div>
      <p className="hint">{view === "auto" ? "Ou continue rolando: a câmera mostra os dois." : <button className="link" onClick={() => set({ view: "auto" })}>Voltar ao roteiro do scroll</button>}</p>
    </Section>
  );
}

// ── 04 ───────────────────────────────────────────────────────────────
function Services() {
  const shown = useStore((s) => (s.chapter === 3 ? s.shown : 0));
  const manual = useStore((s) => s.wizardStep !== null);
  return (
    <Section i={3} side="right">
      <h2 id="servicos-t" className="h-lg"><Words text="Do pedido ao protocolo, em sete passos." to={0.12} /></h2>
      <p className="fine"><Badge k="demo" /> nenhum protocolo real é criado nesta apresentação</p>
      <ol className="steps-list">
        {FLOW_STEPS.map((st, k) => (
          <li key={st.title} data-on={k === shown} data-done={k < shown}>
            <button onClick={() => set({ wizardStep: k })} aria-current={k === shown ? "step" : undefined}>
              <span className="n">{k + 1}</span>
              <span><strong>{st.title}</strong>{k === shown && <small>{st.text}</small>}</span>
            </button>
          </li>
        ))}
      </ol>
      {manual && <button className="link" onClick={() => set({ wizardStep: null })}>Seguir o scroll novamente</button>}
    </Section>
  );
}

// ── 05 ───────────────────────────────────────────────────────────────
function Protocols() {
  const shown = useStore((s) => (s.chapter === 4 ? s.shown : 0));
  const manual = useStore((s) => s.status !== null);
  const cur = STATUS_FLOW[shown];
  return (
    <Section i={4} side="left">
      <h2 id="protocolos-t" className="h-lg"><Words text="Você sempre sabe em que pé está." to={0.12} /></h2>
      <p className="sub">Cada mudança de situação fica no histórico do protocolo — com justificativa quando a equipe pede complemento, recusa ou cancela.</p>
      <div className="status-chips" role="group" aria-label="Situações do protocolo">
        {STATUS_FLOW.map((st, k) => (
          <button key={st.key} className={`chip tone-${st.tone}`} aria-pressed={k === shown} onClick={() => set({ status: st.key as AppState["status"] })}>{st.label}</button>
        ))}
      </div>
      <div className="status-card" key={cur.key}>
        <strong>{cur.label}</strong>
        <p>{cur.text}</p>
      </div>
      {manual && <button className="link" onClick={() => set({ status: null })}>Seguir o scroll novamente</button>}
    </Section>
  );
}

// ── 06 ───────────────────────────────────────────────────────────────
function PublicInfo() {
  const shown = useStore((s) => (s.chapter === 5 ? s.shown : 0));
  const manual = useStore((s) => s.module !== null);
  const m = INFO_MODULES[shown];
  return (
    <Section i={5} side="left">
      <h2 id="informacao-t" className="h-lg"><Words text="Informação pública, sempre com fonte." to={0.12} /></h2>
      <div className="mod-chips" role="group" aria-label="Módulos de informação pública">
        {INFO_MODULES.map((mo, k) => (
          <button key={mo.key} aria-pressed={k === shown} onClick={() => set({ module: mo.key })}><Icon name={mo.icon as IconName} size="sm" />{mo.label}</button>
        ))}
      </div>
      <div className="status-card" key={m.key}>
        <strong>{m.label}</strong>
        <p>{m.text}</p>
        <div className="row-badges"><Badge k="disponivel">Módulo disponível</Badge><span className="muted-s">Sem registros publicados até agora</span></div>
      </div>
      <p className="fine">O mapa interativo segue <Badge k="nao-integrado" /> até a definição da base cartográfica oficial.</p>
      {manual && <button className="link" onClick={() => set({ module: null })}>Seguir o scroll novamente</button>}
    </Section>
  );
}

// ── 07 ───────────────────────────────────────────────────────────────
function Participation() {
  const supported = useStore((s) => s.demoSupported);
  return (
    <Section i={6} side="left">
      <h2 id="participacao-t" className="h-lg"><Words text="Ideias da comunidade, com apoio e conversa." to={0.14} /></h2>
      <p className="sub">Propostas são separadas dos protocolos: servem para sugerir, apoiar e debater, com comentários moderados. Temas cadastrados: Cultura, Educação, Infraestrutura, Meio ambiente, Mobilidade, Saúde e Segurança urbana.</p>
      <div className="demo-box">
        <p className="fine"><Badge k="demo" /> a proposta ao lado é um exemplo; o apoio não é registrado</p>
        <button className={`cta ${supported ? "ghost" : ""}`} aria-pressed={supported} onClick={() => { ui(supported ? "tap" : "success"); store.set({ demoSupported: !supported }); }}>
          <Icon name="heart" />{supported ? "Apoio de demonstração dado" : "Experimente apoiar"}
        </button>
      </div>
      <p className="fine">Hoje não há propostas publicadas na plataforma.</p>
    </Section>
  );
}

// ── 08 ───────────────────────────────────────────────────────────────
const TRUST: { icon: IconName; title: string; text: string }[] = [
  { icon: "shield", title: "Nada inventado", text: "Sem fonte verificada, o módulo aparece como não integrado. Zero é mostrado como zero." },
  { icon: "users", title: "Revisão por outra pessoa", text: "Avisos só são publicados depois de aprovados por alguém diferente de quem escreveu." },
  { icon: "lock", title: "Privacidade", text: "Localização de cidadãos nunca é pública. Sem dados clínicos ou de estudantes." },
  { icon: "history", title: "Auditoria", text: "Ações da gestão ficam registradas e podem ser auditadas." },
];
const LEGEND: { k: Honesty; text: string }[] = [
  { k: "disponivel", text: "Funciona hoje na plataforma." },
  { k: "preparacao", text: "Existe, mas depende de configuração ou autorização." },
  { k: "nao-integrado", text: "Sem fonte oficial conectada (ex.: login gov.br, mapa)." },
  { k: "demo", text: "Exemplo desta apresentação. Nada é gravado." },
];
function Trust() {
  return (
    <Section i={7} side="right">
      <h2 id="confianca-t" className="h-lg"><Words text="Transparência começa por dizer o que ainda não existe." to={0.18} /></h2>
      <ul className="trust">
        {TRUST.map((x) => <li key={x.title}><Icon name={x.icon} /><div><strong>{x.title}</strong><p>{x.text}</p></div></li>)}
      </ul>
      <ul className="legend" aria-label="Legenda dos rótulos">
        {LEGEND.map((l) => <li key={l.k}><Badge k={l.k} /><span>{l.text}</span></li>)}
      </ul>
    </Section>
  );
}

// ── 09 ───────────────────────────────────────────────────────────────
const RING: { icon: IconName; label: string; k: Honesty }[] = [
  { icon: "inbox", label: "Solicitações", k: "disponivel" }, { icon: "history", label: "Protocolos", k: "disponivel" },
  { icon: "scale", label: "Acesso à informação", k: "disponivel" }, { icon: "calendar", label: "Agendamentos", k: "preparacao" },
  { icon: "megaphone", label: "Avisos", k: "disponivel" }, { icon: "crane", label: "Obras", k: "disponivel" },
  { icon: "school", label: "Educação", k: "disponivel" }, { icon: "health", label: "Saúde", k: "disponivel" },
  { icon: "bulb", label: "Participação", k: "disponivel" }, { icon: "map", label: "Mapa", k: "nao-integrado" },
];
function Summary() {
  return (
    <Section i={8} side="center">
      <h2 id="resumo-t" className="h-xl"><Words text="Dez módulos. Uma plataforma." to={0.15} /></h2>
      <div className="ring-host">
        {RING.map((r, k) => (
          <div key={r.label} className="bb pill" ref={(el) => registerBillboard(`ring-${k}`, el)}>
            <Icon name={r.icon} size="sm" /><span>{r.label}</span><Badge k={r.k}>{""}</Badge>
          </div>
        ))}
      </div>
      <p className="sub bottom">Ponto verde: disponível · âmbar: em preparação · cinza: não integrado</p>
    </Section>
  );
}

// ── 10 ───────────────────────────────────────────────────────────────
function Final() {
  return (
    <Section i={9} side="center">
      <h2 id="final-t" className="h-xxl"><Words text="Sua cidade. Sua voz. Seu futuro." from={0} to={0.3} /></h2>
      <div className="row-c">
        <a className="cta" href={PLATFORM_URL} target="_blank" rel="noopener" onClick={() => ui("start")}>CONHECER A PLATAFORMA <Icon name="arrowUpRight" /></a>
        <button className="cta ghost" onClick={() => { ui("tap"); store.set({ view: "auto", wizardStep: null, status: null, module: null, demoSupported: false }); scrollToChapter(0); }}>
          <Icon name="back" />Reiniciar experiência
        </button>
      </div>
      <p className="fine">Projeto acadêmico em preparação · ainda não é canal oficial da prefeitura de São Lourenço da Serra.</p>
    </Section>
  );
}

export function Story() {
  return (
    <main className="story" style={{ height: `${(TOTAL + 1) * 100}vh` }}>
      <Intro /><WhatIs /><Experience /><Services /><Protocols /><PublicInfo /><Participation /><Trust /><Summary /><Final />
    </main>
  );
}
