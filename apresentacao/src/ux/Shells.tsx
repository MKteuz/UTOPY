import type { ReactNode } from "react";
import { Icon, LogoMark, type IconName } from "./icon";

/**
 * Reproduções estruturais dos layouts reais do Utopy (public-header.tsx, portal-shell.tsx,
 * public-page.tsx), com as mesmas classes CSS. Os links são inertes: é uma vitrine, não navega.
 */
export function Brand() {
  return (
    <a className="brand"><span className="brand-mark"><LogoMark /></span><span className="brand-word">utopy</span></a>
  );
}

const PUBLIC_NAV = ["Serviços", "Avisos", "Obras", "Educação", "Transparência", "Mapa", "Como funciona"];

export function PublicHeader({ active }: { active?: string }) {
  return (
    <header className="site-header" data-scrolled="true">
      <div className="wrap">
        <Brand />
        <nav className="site-nav">
          {PUBLIC_NAV.map((l) => <a key={l} aria-current={l === active ? "page" : undefined}>{l}</a>)}
        </nav>
        <div className="site-actions">
          <span className="icon-btn"><Icon name="moon" /></span>
          <span className="btn btn-quiet hide-mobile">Entrar</span>
          <span className="btn btn-primary hide-mobile">Criar conta</span>
          <span className="icon-btn mobile-only"><Icon name="menu" /></span>
        </div>
      </div>
    </header>
  );
}

export function PublicPage({ title, lead, crumb, children }: { title: string; lead?: ReactNode; crumb: string; children: ReactNode }) {
  return (
    <>
      <PublicHeader active={crumb} />
      <div className="wrap">
        <header className="page-hero">
          <nav className="breadcrumb"><a>Início</a><span>/ <a>{crumb}</a></span></nav>
          <div className="row-between" style={{ alignItems: "flex-end" }}><h1>{title}</h1></div>
          {lead && <p>{lead}</p>}
        </header>
        <div className="stack-lg">{children}</div>
      </div>
    </>
  );
}

const CITIZEN_NAV: { label: string; icon: IconName; group?: string }[] = [
  { label: "Visão geral", icon: "home" },
  { label: "Protocolos", icon: "inbox" },
  { label: "Relatar problema", icon: "pin" },
  { label: "Agendamentos", icon: "calendar" },
  { label: "Acesso à informação", icon: "scale" },
  { label: "Participação", icon: "bulb", group: "Comunidade" },
  { label: "Enquetes", icon: "poll", group: "Comunidade" },
  { label: "Educação", icon: "school", group: "Informação" },
  { label: "Saúde", icon: "health", group: "Informação" },
  { label: "Transporte", icon: "bus", group: "Informação" },
  { label: "Mapa", icon: "map", group: "Informação" },
  { label: "Avisos", icon: "bell", group: "Conta" },
  { label: "Perfil e privacidade", icon: "user", group: "Conta" },
];
const BOTTOM: { label: string; icon: IconName; primary?: boolean }[] = [
  { label: "Início", icon: "home" }, { label: "Protocolos", icon: "inbox" }, { label: "Abrir", icon: "plus", primary: true },
  { label: "Avisos", icon: "bell" }, { label: "Perfil", icon: "user" },
];

export function PortalShell({ active, bottom, children }: { active: string; bottom: string; children: ReactNode }) {
  return (
    <div className="portal" data-drawer="closed" data-bottom-nav="true">
      <aside className="sidebar">
        <div className="row-between"><Brand /></div>
        <p className="sidebar-context">Portal do cidadão</p>
        <nav>
          <ul className="side-nav">
            {CITIZEN_NAV.map((item, i) => (
              <li key={item.label}>
                {item.group && item.group !== CITIZEN_NAV[i - 1]?.group && <p className="side-group">{item.group}</p>}
                <a className="side-link" aria-current={item.label === active ? "page" : undefined}>
                  <span className="icon-circle"><Icon name={item.icon} /></span>{item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar-foot">
          <div className="user-card">
            <span className="avatar">DM</span>
            <span><strong>Conta de demonstração</strong><small>Cidadão</small></span>
            <span className="icon-btn"><Icon name="logout" /></span>
          </div>
        </div>
      </aside>
      <div className="portal-main">
        <header className="topbar">
          <span className="icon-btn portal-drawer-toggle"><Icon name="menu" /></span>
          <h1>{active}</h1>
          <div className="topbar-actions"><span className="icon-btn"><Icon name="moon" /></span><span className="icon-btn"><Icon name="bell" /></span></div>
        </header>
        <main className="portal-content">{children}</main>
      </div>
      <nav className="bottom-nav">
        {BOTTOM.map((b) => (
          <a key={b.label} className={b.primary ? "primary-action" : undefined} aria-current={b.label === bottom ? "page" : undefined}>
            <span><Icon name={b.icon} /></span><span>{b.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

export function StateMessage({ kind, title, children }: { kind: "empty" | "not_configured"; title?: string; children: ReactNode }) {
  return (
    <div className="state" data-kind={kind}>
      <span className="state-icon"><Icon name={kind === "empty" ? "inbox" : "plug"} /></span>
      <h3>{title ?? (kind === "empty" ? "Sem registros" : "Não integrado")}</h3>
      <p>{children}</p>
    </div>
  );
}

export function Tag({ tone = "neutral", children, plain }: { tone?: string; children: ReactNode; plain?: boolean }) {
  return <span className={["tag", tone !== "neutral" ? `tag-${tone}` : "", plain ? "tag-plain" : ""].filter(Boolean).join(" ")}>{children}</span>;
}

/** Selo fixo nas telas com conteúdo demonstrativo (nunca gravado). */
export function DemoRibbon() {
  return <div className="x-demo-ribbon">Demonstração · nada aqui é registrado</div>;
}
