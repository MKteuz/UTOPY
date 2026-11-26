import { notFound } from "next/navigation";
import { z } from "zod";
import { PublicPage, SourceLine } from "@/components/layouts/public-page";
import { StateMessage } from "@/components/feedback/data-state";
import { TimelineList } from "@/components/data-display";
import { Tag } from "@/components/ui/tag";
import { formatDate } from "@/lib/formatting";
import { LOCATION_PRECISION_LABEL, type LocationPrecision } from "@/domain/requests";
import { WORK_STATUS_LABEL, WORK_STATUS_TONE } from "@/features/works";
import { getPublishedWork } from "@/server/repositories/public-content";

export default async function WorkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const res = await getPublishedWork(id);
  if (res.state === "empty") notFound();
  if (res.state !== "ok") return <PublicPage title="Obra" crumbs={[{ href: "/obras", label: "Obras" }]}><StateMessage kind={res.state} /></PublicPage>;
  const w = res.data;
  const updates = [...(w.work_updates ?? [])].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on));
  return (
    <PublicPage title={w.title} crumbs={[{ href: "/obras", label: "Obras" }]} aside={<Tag tone={WORK_STATUS_TONE[w.status]}>{WORK_STATUS_LABEL[w.status] ?? w.status}</Tag>}>
      <div className="grid-2">
        <article className="panel stack">
          <p>{w.description}</p>
          <dl className="meta-list">
            <div><dt>Local</dt><dd>{w.location_text ?? "Não informado"} · {LOCATION_PRECISION_LABEL[w.location_precision as LocationPrecision]}</dd></div>
            <div><dt>Início</dt><dd>{w.started_on ? formatDate(w.started_on) : "Não informado"}</dd></div>
            <div><dt>Previsão de término</dt><dd>{w.expected_end_on ? formatDate(w.expected_end_on) : "Não informada"}</dd></div>
            <div><dt>Referência orçamentária</dt><dd>{w.budget_reference ?? "Não informada"}</dd></div>
          </dl>
          {w.progress_percent !== null && (
            <div className="stack-sm">
              <div className="progress" role="progressbar" aria-valuenow={w.progress_percent} aria-valuemin={0} aria-valuemax={100} aria-label="Andamento"><span style={{ width: `${w.progress_percent}%` }} /></div>
              <p className="text-sm">{w.progress_percent}% — critério: {w.progress_criteria}. Fonte: {w.progress_source}.</p>
            </div>
          )}
          <SourceLine source={w.source_reference} updated={formatDate(w.updated_at)} />
        </article>
        <section className="panel" aria-labelledby="upd">
          <div className="panel-head"><h2 id="upd">Atualizações</h2></div>
          {updates.length ? (
            <TimelineList items={updates.map((u, i) => ({ id: u.id, title: u.title, time: formatDate(u.occurred_on), body: `${u.body} (Fonte: ${u.source_reference})`, current: i === 0 }))} />
          ) : <StateMessage kind="empty" compact>Nenhuma atualização publicada.</StateMessage>}
        </section>
      </div>
    </PublicPage>
  );
}
