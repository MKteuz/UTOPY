import { notFound } from "next/navigation";
import { PublicPage, SourceLine } from "@/components/layouts/public-page";
import { StateMessage } from "@/components/feedback/data-state";
import { formatDate, formatDateTime } from "@/lib/formatting";
import { getPublishedNotice } from "@/server/repositories/public-content";
import { z } from "zod";

export default async function NoticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const notice = await getPublishedNotice(id);
  if (notice.state === "empty") notFound();
  if (notice.state !== "ok") {
    return <PublicPage title="Aviso" crumbs={[{ href: "/avisos", label: "Avisos" }]}><StateMessage kind={notice.state} /></PublicPage>;
  }
  const n = notice.data;
  return (
    <PublicPage title={n.title} crumbs={[{ href: "/avisos", label: "Avisos" }]} lead={n.summary ?? undefined}>
      <article className="panel prose">
        <p className="text-sm muted">Publicado em {formatDate(n.published_at)}</p>
        {n.corrected_at && <p className="alert alert-warning">Corrigido em {formatDateTime(n.corrected_at)}{n.correction_note ? `: ${n.correction_note}` : ""}</p>}
        {n.body.split(/\n{2,}/).map((para, i) => (<p key={i}>{para}</p>))}
        <SourceLine source={n.source_reference} />
      </article>
    </PublicPage>
  );
}
