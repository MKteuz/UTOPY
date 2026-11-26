import { PageIntro, Panel } from "@/components/data-display";
import { ProposalBrowser } from "@/features/participation/proposal-list";
import { ProposalComposer } from "@/features/participation/proposal-composer";
import { SubmitButton } from "@/components/ui/submit-button";
import { toggleSupportAction } from "@/server/actions/citizen";
import { requireCitizen } from "@/server/auth/guards";
import { listMySupports } from "@/server/repositories/citizen";
import { listProposalTopics } from "@/server/repositories/public-content";

export default async function CitizenParticipationPage({ searchParams }: { searchParams: Promise<{ tema?: string; ordem?: string; pagina?: string }> }) {
  const guard = await requireCitizen("/cidadao/participacao");
  if (!guard.ok) return null;
  const sp = await searchParams;
  const [supports, topics] = await Promise.all([listMySupports(), listProposalTopics()]);
  const mine = new Set(supports.state === "ok" ? supports.data.map((s) => s.proposal_id) : []);
  const userId = guard.viewer.userId;
  return (
    <>
      <PageIntro title="Participação" description="Proponha melhorias para a cidade e apoie ideias de outras pessoas. Um apoio por pessoa em cada proposta." />
      <div className="grid-2">
        <ProposalBrowser basePath="/cidadao/participacao" topic={sp.tema} sort={sp.ordem === "apoios" ? "supports" : "recent"} page={Math.max(1, Number(sp.pagina) || 1)}
          renderActions={(p) => (
            <span className="row">
              <a className="btn btn-quiet btn-sm" href={`/cidadao/participacao/${p.id}`}>Comentar</a>
              {p.author_id !== userId && (p.status === "published" || p.status === "under_review") && (
                <form action={toggleSupportAction}>
                  <input type="hidden" name="proposalId" value={p.id} />
                  <input type="hidden" name="supported" value={String(mine.has(p.id))} />
                  <SubmitButton size="sm" variant={mine.has(p.id) ? "secondary" : "outline"} icon="heart">{mine.has(p.id) ? "Apoiada" : "Apoiar"}</SubmitButton>
                </form>
              )}
            </span>
          )} />
        <Panel title="Publicar uma proposta" description="Proposta é pública. Para pedir um serviço, use Protocolos.">
          {topics.state === "ok" ? <ProposalComposer topics={topics.data} /> : <p className="text-sm muted">Temas ainda não cadastrados.</p>}
        </Panel>
      </div>
    </>
  );
}
