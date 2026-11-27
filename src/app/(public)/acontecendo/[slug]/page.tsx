import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicPage } from "@/components/layouts/public-page";
import { StateMessage } from "@/components/feedback/data-state";
import { TimelineList } from "@/components/data-display";
import { Icon } from "@/components/ui/icon";
import { ShareButton } from "@/components/ui/share-button";
import { Tag } from "@/components/ui/tag";
import { formatDate } from "@/lib/formatting";
import { CLASSIFICATION_LABEL, CLASSIFICATION_TONE, themeLabel, type Classification } from "@/domain/themes";
import { getLocalTopic } from "@/server/repositories/engagement";

const SOURCE_KIND: Record<string, string> = { primary: "Fonte primária", press: "Imprensa", other: "Outra fonte" };
const valid = (s: string) => /^[a-z0-9-]{3,80}$/.test(s);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!valid(slug)) return { title: "Assunto" };
  const t = await getLocalTopic(slug);
  return t.state === "ok" ? { title: t.data.title, description: t.data.summary } : { title: "Assunto" };
}

export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!valid(slug)) notFound();
  const res = await getLocalTopic(slug);
  if (res.state === "empty") notFound();
  const crumbs = [{ href: "/acontecendo", label: "Acontecendo" }];
  if (res.state !== "ok") return <PublicPage title="Assunto" crumbs={crumbs}><StateMessage kind={res.state} /></PublicPage>;
  const t = res.data;
  const c = t.classification as Classification;
  const sources = [...t.local_topic_sources].sort((a, b) => a.position - b.position);
  const updates = [...t.local_topic_updates].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on));
  return (
    <PublicPage title={t.title} crumbs={crumbs} lead={t.summary}
      aside={<span className="row"><Tag tone={CLASSIFICATION_TONE[c]}>{CLASSIFICATION_LABEL[c]}</Tag><Tag plain>{themeLabel(t.category)}</Tag></span>}>
      <div className="grid-2">
        <article className="panel stack">
          <div className="topic-body">{t.body}</div>
          <dl className="meta-list">
            <div><dt>Data de publicação na origem</dt><dd>{formatDate(t.published_on)}</dd></div>
            <div><dt>Última verificação</dt><dd>{formatDate(t.verified_on)}</dd></div>
            {t.location_text && <div><dt>Local</dt><dd>{t.location_text}</dd></div>}
            <div><dt>Classificação</dt><dd>{CLASSIFICATION_LABEL[c]}</dd></div>
          </dl>
          <div className="row">
            {t.related_poll_id && <Link className="btn btn-primary btn-sm" href={`/enquetes/${t.related_poll_id}`}><Icon name="poll" size="sm" />Participar da enquete</Link>}
            {t.related_work_id && <Link className="btn btn-outline btn-sm" href={`/obras/${t.related_work_id}`}><Icon name="crane" size="sm" />Ver a obra</Link>}
            <ShareButton path={`/acontecendo/${t.slug}`} title={t.title} />
          </div>
        </article>
        <aside className="stack">
          <section className="panel" aria-labelledby="fontes">
            <div className="panel-head"><div><h2 id="fontes">Fontes</h2><p>Links para os documentos originais.</p></div></div>
            <ul className="source-list">
              {sources.map((s) => (
                <li key={s.id} className="stack-sm">
                  <a className="link" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}<span className="sr-only"> (abre em nova aba)</span> <Icon name="arrowUpRight" size="sm" /></a>
                  <span className="text-xs muted">{s.publisher} · {SOURCE_KIND[s.kind] ?? s.kind}{s.published_on ? ` · publicada em ${formatDate(s.published_on)}` : ""} · acessada em {formatDate(s.accessed_on)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="panel" aria-labelledby="atualizacoes">
            <div className="panel-head"><h2 id="atualizacoes">Atualizações</h2></div>
            {updates.length ? (
              <TimelineList items={updates.map((u, i) => ({ id: u.id, title: u.title, time: formatDate(u.occurred_on), body: u.body, current: i === 0 }))} />
            ) : <StateMessage kind="empty" compact>Nenhuma atualização registrada depois da publicação.</StateMessage>}
          </section>
        </aside>
      </div>
      <Link className="btn btn-quiet" href="/acontecendo"><Icon name="back" size="sm" />Todos os assuntos</Link>
    </PublicPage>
  );
}
