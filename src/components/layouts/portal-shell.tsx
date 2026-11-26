"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, LogoMark, type IconName } from "@/components/ui/icon";
import { ThemeToggle } from "./theme";

export type ShellNavItem = { href: string; label: string; icon: IconName; group?: string; exact?: boolean; badge?: number };
export type ShellBottomItem = { href: string; label: string; icon: IconName; exact?: boolean; primary?: boolean };

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function PortalShell({ context, nav, bottomNav, user, unread, signOut, children, homeHref }: {
  context: string;
  nav: ShellNavItem[];
  bottomNav?: ShellBottomItem[];
  user: { name: string; detail: string; initials: string };
  unread: number | null;
  signOut: (formData: FormData) => void | Promise<void>;
  children: ReactNode;
  homeHref: string;
}) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer]);

  // O item ativo é o de href mais longo que casa com a rota (evita marcar "Protocolos" em "Protocolos/novo" e vice-versa).
  const activeHref = nav.filter((n) => isActive(pathname, n.href, n.exact)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const title = nav.find((n) => n.href === activeHref)?.label ?? context;

  return (
    <div className="portal" data-drawer={drawer ? "open" : "closed"} data-bottom-nav={bottomNav ? "true" : undefined}>
      {drawer && <button className="portal-scrim" type="button" aria-label="Fechar menu" tabIndex={-1} onClick={() => setDrawer(false)} />}
      <aside className="sidebar" id="portal-nav" aria-label={`Navegação do ${context}`}>
        <div className="row-between">
          <Link className="brand" href={homeHref}><span className="brand-mark"><LogoMark /></span><span className="brand-word">utopy</span></Link>
          {drawer && <button className="icon-btn" type="button" aria-label="Fechar menu" onClick={() => setDrawer(false)}><Icon name="close" /></button>}
        </div>
        <p className="sidebar-context">{context}</p>
        <nav>
          <ul className="side-nav">
            {nav.map((item, i) => {
              const header = item.group && item.group !== nav[i - 1]?.group ? item.group : null;
              return (
                <li key={item.href}>
                  {header && <p className="side-group">{header}</p>}
                  <Link className="side-link" href={item.href} onClick={() => setDrawer(false)} aria-current={item.href === activeHref ? "page" : undefined}>
                    <span className="icon-circle"><Icon name={item.icon} /></span>
                    {item.label}
                    {item.badge ? <span className="count-pill" aria-label={`${item.badge} novos`}>{item.badge}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="sidebar-foot">
          <div className="user-card">
            <span className="avatar" aria-hidden="true">{user.initials}</span>
            <span><strong>{user.name}</strong><small>{user.detail}</small></span>
            <form action={signOut}>
              <button className="icon-btn" type="submit" aria-label="Sair da conta" title="Sair"><Icon name="logout" /></button>
            </form>
          </div>
          <Link className="btn btn-quiet btn-sm" href="/"><Icon name="back" size="sm" />Portal público</Link>
        </div>
      </aside>

      <div className="portal-main">
        <header className="topbar">
          <button className="icon-btn portal-drawer-toggle" type="button" aria-label="Abrir menu" aria-expanded={drawer} aria-controls="portal-nav" onClick={() => setDrawer(true)}>
            <Icon name="menu" />
          </button>
          <h1>{title}</h1>
          <div className="topbar-actions">
            <ThemeToggle />
            {unread !== null && (
              <Link className="icon-btn" href={homeHref === "/cidadao" ? "/cidadao/avisos" : "/gestao"} aria-label={unread > 0 ? `Avisos: ${unread} não lidos` : "Avisos"} style={{ position: "relative" }}>
                <Icon name="bell" />
                {unread > 0 && <span className="dot" aria-hidden="true" />}
              </Link>
            )}
          </div>
        </header>
        <main className="portal-content" id="conteudo" tabIndex={-1}>{children}</main>
      </div>

      {bottomNav && (
        <nav className="bottom-nav" aria-label="Atalhos">
          {bottomNav.map((b) => (
            <Link key={b.href} href={b.href} className={b.primary ? "primary-action" : undefined} aria-current={isActive(pathname, b.href, b.exact) && !(b.href === "/cidadao/protocolos" && pathname.endsWith("/novo")) ? "page" : undefined}>
              <span><Icon name={b.icon} /></span>
              <span>{b.label}</span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
