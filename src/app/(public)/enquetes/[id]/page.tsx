import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PublicPage } from "@/components/layouts/public-page";
import { StateMessage } from "@/components/feedback/data-state";
import { ShareButton } from "@/components/ui/share-button";
import { Icon } from "@/components/ui/icon";
import { PollCard } from "@/features/polls/poll-card";
import { TopicGrid } from "@/features/local/topic-card";
import { getParticipant } from "@/server/auth/participant";
import { getPoll, listLocalTopics, listMyVotes } from "@/server/repositories/engagement";

export default async function PollPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [poll, who] = await Promise.all([getPoll(id), getParticipant()]);
  if (poll.state === "empty") notFound();
  if (poll.state !== "ok") return <PublicPage title="Enquete" crumbs={[{ href: "/enquetes", label: "Enquetes" }]}><StateMessage kind={poll.state} /></PublicPage>;
  const [votes, topics] = await Promise.all([
    who.userId ? listMyVotes(who.userId) : Promise.resolve(null),
    listLocalTopics({ limit: 50 }),
  ]);
  const mine = votes?.state === "ok" ? votes.data.find((v) => v.poll_id === id)?.option_id : undefined;
  const related = topics.state === "ok" ? topics.data.filter((t) => t.related_poll_id === id) : [];
  const p = poll.data;
  return (
    <PublicPage title={p.description ?? "Enquete"} crumbs={[{ href: "/enquetes", label: "Enquetes" }]} aside={<ShareButton path={`/enquetes/${p.id}`} title={p.title} />}>
      <div className="grid-2">
        <PollCard poll={p} mine={mine} voter={who.state} detailHref={`/enquetes/${p.id}`} />
        <aside className="stack">
          <section className="panel panel-muted stack-sm" aria-labelledby="regras">
            <h2 id="regras" style={{ fontSize: "var(--text-lg)" }}>Como funciona</h2>
            <ul className="text-sm stack-sm" style={{ paddingLeft: "1.1em" }}>
              <li>É preciso entrar com uma conta de cidadão para votar.</li>
              <li>Cada conta vota uma única vez; o voto não pode ser trocado.</li>
              <li>Percentuais e participantes são calculados a partir dos votos registrados no banco de dados.</li>
              <li>Ninguém vê em quem você votou. Os resultados são sempre agregados.</li>
              <li>O resultado é uma opinião da comunidade e não obriga a Prefeitura a nada.</li>
            </ul>
          </section>
          <Link className="btn btn-quiet" href="/enquetes"><Icon name="back" size="sm" />Todas as enquetes</Link>
        </aside>
      </div>
      {related.length > 0 && (
        <section className="stack" aria-labelledby="ctx">
          <h2 id="ctx" style={{ fontSize: "var(--text-xl)" }}>Para entender o contexto</h2>
          <TopicGrid topics={related} />
        </section>
      )}
    </PublicPage>
  );
}
