import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PublicPage, SourceLine } from "@/components/layouts/public-page";
import { StateMessage } from "@/components/feedback/data-state";
import { TimelineList } from "@/components/data-display";
import { Icon } from "@/components/ui/icon";
import { ShareButton } from "@/components/ui/share-button";
import { Tag } from "@/components/ui/tag";
import { formatDate } from "@/lib/formatting";
import { themeLabel } from "@/domain/themes";
import { LOCATION_PRECISION_LABEL, type LocationPrecision } from "@/domain/requests";
import { WORK_STATUS_LABEL, WORK_STATUS_TONE, formatBRL } from "@/features/works";
import { getPublishedWork } from "@/server/repositories/public-content";

const LINK_KIND: Record<string, string> = { official_source: "Fonte oficial", document: "Documento", photo: "Foto autorizada" };

export default async function WorkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const res = await getPublishedWork(id);
  if (res.state === "empty") notFound();
  if (res.state !== "ok") return <PublicPage title="Obra" crumbs={[{ href: "/obras", label: "Obras" }]}><StateMessage kind={res.state} /></PublicPage>;
  const w = res.data;
  const updates = [...(w.work_updates ?? [])].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on));
  const links = [...(w.work_links ?? [])].sort((a, b) => a.position - b.position);
  const photos = links.filter((l) => l.kind === "photo");
  return (
    <PublicPage title={w.title} crumbs={[{ href: "/obras", label: "Obras" }]}
      aside={<span className="row"><Tag tone={WORK_STATUS_TONE[w.status]}>{WORK_STATUS_LABEL[w.status] ?? w.status}</Tag><Tag plain>{themeLabel(w.category)}</Tag></span>}>
      <div className="grid-2">
        <article className="panel stack">
          <p>{w.description}</p>
          <dl className="meta-list">
            <div><dt>Situação administrativa</dt><dd>{WORK_STATUS_LABEL[w.status] ?? w.status}</dd></div>
            <div><dt>Data da informação</dt><dd>{w.info_date ? formatDate(w.info_date) : "Não informada"}</dd></div>
            <div><dt>Local</dt><dd>{w.location_text ?? "Não informado"}{w.location_precision !== "none" ? ` · ${LOCATION_PRECISION_LABEL[w.location_precision as LocationPrecision]}` : ""}</dd></div>
            <div><dt>Processo</dt><dd>{w.process_reference ?? "Não informado"}</dd></div>
            <div><dt>Valor de referência (estimado)</dt><dd>{w.reference_value !== null ? formatBRL(w.reference_value) : "Não informado"}</dd></div>
            <div><dt>Valor contratado</dt><dd>{w.contracted_value !== null ? formatBRL(w.contracted_value) : "Sem contrato confirmado"}</dd></div>
            <div><dt>Início</dt><dd>{w.started_on ? formatDate(w.started_on) : "Não informado"}</dd></div>
            <div><dt>Previsão de execução</dt><dd>{w.expected_end_on ? formatDate(w.expected_end_on) : "Não documentada"}</dd></div>
          </dl>
          {w.value_source && <p className="text-xs muted">Origem dos valores: {w.value_source}</p>}
          {w.status_note && <div className="alert alert-warning"><Icon name="info" /><div><p className="text-sm">{w.status_note}</p></div></div>}
          {w.progress_percent !== null && (
            <div className="stack-sm">
              <div className="progress" role="progressbar" aria-valuenow={w.progress_percent} aria-valuemin={0} aria-valuemax={100} aria-label="Andamento"><span style={{ width: `${w.progress_percent}%` }} /></div>
              <p className="text-sm">{w.progress_percent}% — critério: {w.progress_criteria}. Fonte: {w.progress_source}.</p>
            </div>
          )}
          {photos.length > 0 && (
            <div className="stack-sm">
              <h2 style={{ fontSize: "var(--text-lg)" }}>Fotos</h2>
              <ul className="row" style={{ listStyle: "none" }}>
                {photos.map((ph) => <li key={ph.id}><a className="link" href={ph.url} target="_blank" rel="noopener noreferrer">{ph.title}</a></li>)}
              </ul>
            </div>
          )}
          <SourceLine source={w.source_reference} updated={formatDate(w.updated_at)} />
          <ShareButton path={`/obras/${w.id}`} title={w.title} />
        </article>
        <aside className="stack">
          <section className="panel" aria-labelledby="docs">
            <div className="panel-head"><div><h2 id="docs">Fonte oficial e documentos</h2><p>Links para as publicações originais.</p></div></div>
            {links.filter((l) => l.kind !== "photo").length ? (
              <ul className="source-list">
                {links.filter((l) => l.kind !== "photo").map((l) => (
                  <li key={l.id} className="stack-sm">
                    <a className="link" href={l.url} target="_blank" rel="noopener noreferrer">{l.title}<span className="sr-only"> (abre em nova aba)</span> <Icon name="arrowUpRight" size="sm" /></a>
                    <span className="text-xs muted">{LINK_KIND[l.kind] ?? l.kind}</span>
                  </li>
                ))}
              </ul>
            ) : <StateMessage kind="empty" compact>Nenhum documento vinculado.</StateMessage>}
          </section>
          <section className="panel" aria-labelledby="upd">
            <div className="panel-head"><h2 id="upd">Histórico de atualizações</h2></div>
            {updates.length ? (
              <TimelineList items={updates.map((u, i) => ({ id: u.id, title: u.title, time: formatDate(u.occurred_on), body: `${u.body} (Fonte: ${u.source_reference})`, current: i === 0 }))} />
            ) : <StateMessage kind="empty" compact>Nenhuma atualização publicada.</StateMessage>}
          </section>
        </aside>
      </div>
      <Link className="btn btn-quiet" href="/obras"><Icon name="back" size="sm" />Todas as obras</Link>
    </PublicPage>
  );
}
