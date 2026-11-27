import Link from "next/link";
import type { ReactNode } from "react";
import { DataView } from "@/components/feedback/data-state";
import { Pagination } from "@/components/data-display";
import { Tag } from "@/components/ui/tag";
import { Icon } from "@/components/ui/icon";
import { PROPOSAL_STATUS_LABEL, type ProposalStatus } from "@/domain/status";
import { formatRelative, initials } from "@/lib/formatting";
import { listProposalTopics, listPublicProposals, type ProposalRow } from "@/server/repositories/public-content";

const PAGE_SIZE = 10;

export async function ProposalBrowser({ basePath, topic, sort, page, renderActions }: {
  basePath: string; topic?: string; sort: "recent" | "supports"; page: number;
  renderActions?: (p: ProposalRow) => ReactNode;
}) {
  const topicId = topic && /^[0-9a-f-]{36}$/i.test(topic) ? topic : undefined;
  const [topics, proposals] = await Promise.all([listProposalTopics(), listPublicProposals({ topic: topicId, sort, page, pageSize: PAGE_SIZE, lookahead: true })]);
  const href = (q: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { tema: topicId, ordem: sort === "supports" ? "apoios" : undefined, pagina: undefined, ...q };
    Object.entries(merged).forEach(([k, v]) => v && sp.set(k, v));
    const s = sp.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const hasNext = proposals.state === "ok" && proposals.data.length > PAGE_SIZE;
  const rows = proposals.state === "ok" ? { state: "ok" as const, data: proposals.data.slice(0, PAGE_SIZE) } : proposals;

  return (
    <div className="stack">
      <div className="row-between">
        <nav className="segmented" aria-label="Filtrar por tema">
          <Link href={href({ tema: undefined })} aria-current={!topicId ? "page" : undefined}>Todos</Link>
          {topics.state === "ok" && topics.data.map((t) => (<Link key={t.id} href={href({ tema: t.id })} aria-current={topicId === t.id ? "page" : undefined}>{t.name}</Link>))}
        </nav>
        <nav className="segmented" aria-label="Ordenar">
          <Link href={href({ ordem: undefined })} aria-current={sort === "recent" ? "page" : undefined}>Recentes</Link>
          <Link href={href({ ordem: "apoios" })} aria-current={sort === "supports" ? "page" : undefined}>Mais apoiadas</Link>
        </nav>
      </div>
      <DataView result={rows} empty="Nenhuma proposta publicada com esses filtros.">
        {(list) => (
          <ol className="stack" style={{ listStyle: "none" }}>
            {list.map((p) => (
              <li key={p.id} className="panel stack-sm">
                <div className="row">
                  <span className="avatar" aria-hidden="true">{initials(p.author_name)}</span>
                  <span className="text-sm"><strong>{p.author_name}</strong> <span className="muted">· {formatRelative(p.created_at)}{p.neighborhood ? ` · ${p.neighborhood}` : ""}</span></span>
                  <span style={{ marginLeft: "auto" }} className="row"><Tag plain>{p.topic_name}</Tag><Tag tone={p.status === "answered" ? "success" : p.status === "under_review" ? "info" : "neutral"}>{PROPOSAL_STATUS_LABEL[p.status as ProposalStatus]}</Tag></span>
                </div>
                <h3 style={{ fontSize: "var(--text-xl)", fontWeight: 400 }}>{p.title}</h3>
                <p className="text-sm"><strong>Problema:</strong> {p.problem}</p>
                <p className="text-sm"><strong>Proposta:</strong> {p.proposal}</p>
                {p.official_response && <div className="alert alert-success"><Icon name="check" /><div><strong>Resposta da administração</strong><p>{p.official_response}</p></div></div>}
                <div className="row text-sm muted">
                  <span className="row" style={{ gap: 6 }}><Icon name="heart" size="sm" />{p.support_count} {p.support_count === 1 ? "apoio" : "apoios"}</span>
                  <span className="row" style={{ gap: 6 }}><Icon name="message" size="sm" />{p.comment_count} {p.comment_count === 1 ? "comentário" : "comentários"}</span>
                  {renderActions && <span style={{ marginLeft: "auto" }}>{renderActions(p)}</span>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </DataView>
      {(page > 1 || hasNext) && (
        <nav className="pagination" aria-label="Paginação">
          <span>Página {page}</span>
          <span className="row">
            {page > 1 ? <Link className="btn btn-outline btn-sm" href={href({ pagina: String(page - 1) })}>Anterior</Link> : <button className="btn btn-outline btn-sm" disabled>Anterior</button>}
            {hasNext ? <Link className="btn btn-outline btn-sm" href={href({ pagina: String(page + 1) })}>Próxima</Link> : <button className="btn btn-outline btn-sm" disabled>Próxima</button>}
          </span>
        </nav>
      )}
    </div>
  );
}
export { Pagination };
