import Link from "next/link";
import type { ReactNode } from "react";

export function PublicPage({ title, lead, crumbs = [], children, aside }: {
  title: string; lead?: ReactNode; crumbs?: { href: string; label: string }[]; children: ReactNode; aside?: ReactNode;
}) {
  return (
    <div className="wrap">
      <header className="page-hero">
        <nav className="breadcrumb" aria-label="Você está em">
          <Link href="/">Início</Link>
          {crumbs.map((c) => (<span key={c.href}>/ <Link href={c.href}>{c.label}</Link></span>))}
        </nav>
        <div className="row-between" style={{ alignItems: "flex-end" }}>
          <h1>{title}</h1>
          {aside}
        </div>
        {lead && <p>{lead}</p>}
      </header>
      <div className="stack-lg">{children}</div>
    </div>
  );
}

export function SourceLine({ source, updated }: { source: string | null | undefined; updated?: string | null }) {
  return (
    <p className="text-xs muted">
      Fonte: {source || "não informada"}{updated ? ` · Atualizado em ${updated}` : ""}
    </p>
  );
}
