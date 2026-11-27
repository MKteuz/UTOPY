import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/layouts/public-page";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Tag } from "@/components/ui/tag";
import { formatInteger } from "@/lib/formatting";
import { ProposalBrowser } from "@/features/participation/proposal-list";
import { listFeaturedProposals } from "@/server/repositories/engagement";

export const metadata: Metadata = { title: "Propostas da comunidade" };

export default async function PublicParticipationPage({ searchParams }: { searchParams: Promise<{ tema?: string; ordem?: string; pagina?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);
  const featured = await listFeaturedProposals(3);
  return (
    <PublicPage title="Propostas da comunidade" crumbs={[{ href: "/participacao", label: "Participação" }]}
      lead="Ideias publicadas por cidadãos, com apoios e comentários moderados. Proposta não é protocolo: para pedir um serviço, use Serviços. Publicar uma proposta aqui não significa que ela foi encaminhada à Prefeitura."
      aside={<ButtonLink href="/cidadao/participacao" icon="plus">Publicar proposta</ButtonLink>}>
      {featured.state === "ok" && (
        <section className="stack" aria-labelledby="destaques">
          <div>
            <h2 id="destaques" style={{ fontSize: "var(--text-xl)" }}>Em destaque</h2>
            <p className="text-sm muted">Ordenadas por participação real: apoios e comentários registrados.</p>
          </div>
          <ul className="topic-grid">
            {featured.data.map((p) => (
              <li key={p.id}>
                <Link className="topic-card" href={`/participacao/${p.id}`}>
                  <span className="row" style={{ gap: 6 }}><Tag plain>{p.topic_name}</Tag></span>
                  <h3>{p.title}</h3>
                  <p>{p.proposal.length > 160 ? `${p.proposal.slice(0, 157)}…` : p.proposal}</p>
                  <span className="topic-foot">
                    <span className="row" style={{ gap: 6 }}><Icon name="heart" size="sm" />{formatInteger(p.support_count)} {p.support_count === 1 ? "apoio" : "apoios"}</span>
                    <span className="row" style={{ gap: 6 }}><Icon name="message" size="sm" />{formatInteger(p.comment_count)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ProposalBrowser basePath="/participacao" topic={sp.tema} sort={sp.ordem === "apoios" ? "supports" : "recent"} page={page}
        renderActions={(p) => <Link className="btn btn-quiet btn-sm" href={`/participacao/${p.id}`}>Ver, apoiar e comentar</Link>} />
    </PublicPage>
  );
}
