import { DataView } from "@/components/feedback/data-state";
import { SourceLine } from "@/components/layouts/public-page";
import { formatDate } from "@/lib/formatting";
import { listPublicInfo, listPublishedNotices } from "@/server/repositories/public-content";

/** Informação pública de saúde/transporte: só entradas verificadas, com fonte. Nada clínico. */
export async function PublicInfoSection({ domain, emptyText }: { domain: "health" | "transport"; emptyText: string }) {
  const [entries, notices] = await Promise.all([listPublicInfo(domain), listPublishedNotices(5, domain)]);
  return (
    <div className="grid-2">
      <section className="panel" aria-labelledby={`${domain}-info`}>
        <div className="panel-head"><h2 id={`${domain}-info`}>Informações verificadas</h2></div>
        <DataView result={entries} empty={emptyText}>
          {(rows) => (
            <ul className="divider-list">
              {rows.map((e) => (
                <li key={e.id} className="stack-sm">
                  <strong>{e.title}</strong>
                  <p className="text-sm">{e.body}</p>
                  <SourceLine source={e.source_reference} updated={e.verified_at ? formatDate(e.verified_at) : formatDate(e.updated_at)} />
                </li>
              ))}
            </ul>
          )}
        </DataView>
      </section>
      <section className="panel" aria-labelledby={`${domain}-not`}>
        <div className="panel-head"><h2 id={`${domain}-not`}>Comunicados</h2></div>
        <DataView result={notices} empty="Nenhum comunicado publicado neste tema." compact>
          {(rows) => (
            <ul className="divider-list">
              {rows.map((n) => (<li key={n.id}><a className="link" href={`/avisos/${n.id}`}>{n.title}</a><p className="text-xs muted">{formatDate(n.published_at)}</p></li>))}
            </ul>
          )}
        </DataView>
      </section>
    </div>
  );
}
