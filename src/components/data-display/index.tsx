import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import type { DataState } from "@/domain/status";
import { formatInteger } from "@/lib/formatting";

export function PageIntro({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="page-intro">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 style={{ fontSize: "var(--text-2xl)" }}>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function Panel({ title, description, actions, children, tone, id }: {
  title?: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; tone?: "muted" | "inverse"; id?: string;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section className={`panel${tone ? ` panel-${tone}` : ""}`} aria-labelledby={headingId} id={id}>
      {(title || actions) && (
        <div className="panel-head">
          <div>
            {title && <h2 id={headingId}>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/** Indicador: mostra número apenas quando a consulta retornou; caso contrário, o estado. */
export function StatTile({ label, result, icon, href }: { label: string; result: DataState<number>; icon: IconName; href?: string }) {
  const value =
    result.state === "ok" ? formatInteger(result.data)
    : result.state === "empty" ? "0"
    : result.state === "not_configured" ? "Não integrado"
    : result.state === "error" ? "Erro ao carregar"
    : "Indisponível";
  const state = result.state === "empty" ? "ok" : result.state;
  const body = (
    <>
      <span className="icon-circle"><Icon name={icon} /></span>
      <span className="stat-value" data-state={state}>{value}</span>
      <span className="stat-label">{label}</span>
    </>
  );
  return href ? <Link className="stat" href={href}>{body}</Link> : <div className="stat">{body}</div>;
}

export function ActionRow({ href, icon, title, description, external }: { href: string; icon: IconName; title: string; description?: string; external?: boolean }) {
  return (
    <li>
      <Link className="action-row" href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        <span className="icon-circle"><Icon name={icon} /></span>
        <span>
          <strong>{title}</strong>
          {description && <small>{description}</small>}
        </span>
        <Icon name="chevronRight" className="chev" />
      </Link>
    </li>
  );
}

export function TimelineList({ items }: { items: { id: string | number; title: string; time: string; body?: string | null; current?: boolean }[] }) {
  return (
    <ol className="timeline">
      {items.map((it) => (
        <li key={it.id} data-current={it.current ? "true" : undefined}>
          <span className="node" aria-hidden="true" />
          <div>
            <strong className="text-sm">{it.title}</strong>
            <time>{it.time}</time>
            {it.body && <p>{it.body}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export type Column<T> = { key: string; header: string; cell: (row: T) => ReactNode; numeric?: boolean; sortable?: boolean };

/** Tabela acessível; no celular cada linha vira cartão (rótulos via data-label). */
export function DataTable<T>({ rows, columns, caption, rowKey, sort, buildSortHref }: {
  rows: T[]; columns: Column<T>[]; caption: string; rowKey: (row: T) => string;
  sort?: { key: string; dir: "asc" | "desc" }; buildSortHref?: (key: string, dir: "asc" | "desc") => string;
}) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key;
              const nextDir = active && sort?.dir === "asc" ? "desc" : "asc";
              return (
                <th key={c.key} scope="col" className={c.numeric ? "num" : undefined} aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined}>
                  {c.sortable && buildSortHref ? (
                    <Link href={buildSortHref(c.key, nextDir)}>
                      {c.header}
                      {active && <span aria-hidden="true">{sort!.dir === "asc" ? "↑" : "↓"}</span>}
                    </Link>
                  ) : c.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c) => (
                <td key={c.key} data-label={c.header} className={c.numeric ? "num" : undefined}>{c.cell(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, pageSize, total, hrefFor }: { page: number; pageSize: number; total: number; hrefFor: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="pagination" aria-label="Paginação">
      <span>Página {page} de {pages} · {formatInteger(total)} {total === 1 ? "registro" : "registros"}</span>
      <span className="row">
        {page > 1 ? <Link className="btn btn-outline btn-sm" href={hrefFor(page - 1)}>Anterior</Link> : <button className="btn btn-outline btn-sm" disabled>Anterior</button>}
        {page < pages ? <Link className="btn btn-outline btn-sm" href={hrefFor(page + 1)}>Próxima</Link> : <button className="btn btn-outline btn-sm" disabled>Próxima</button>}
      </span>
    </nav>
  );
}
