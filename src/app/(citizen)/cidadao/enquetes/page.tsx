import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatDate } from "@/lib/formatting";
import { votePollAction } from "@/server/actions/citizen";
import { requireCitizen } from "@/server/auth/guards";
import { listMyPollVotes } from "@/server/repositories/citizen";
import { listPublishedPolls } from "@/server/repositories/public-content";

const isOpen = (p: { opens_at: string | null; closes_at: string | null }, now = Date.now()) =>
  (!p.opens_at || new Date(p.opens_at).getTime() <= now) && (!p.closes_at || new Date(p.closes_at).getTime() > now);

export default async function PollsPage() {
  const guard = await requireCitizen("/cidadao/enquetes");
  if (!guard.ok) return null;
  const [polls, votes] = await Promise.all([listPublishedPolls(), listMyPollVotes()]);
  const voted = new Map(votes.state === "ok" ? votes.data.map((v) => [v.poll_id, v.option_id]) : []);
  return (
    <>
      <PageIntro title="Enquetes" description="Consultas publicadas pela comunicação institucional. Um voto por pessoa." />
      <DataView result={polls} empty="Nenhuma enquete aberta no momento.">
        {(rows) => (
          <div className="grid-2-even">
            {rows.map((p) => {
              const open = isOpen(p);
              const mine = voted.get(p.id);
              return (
                <Panel key={p.id} title={p.title} description={p.description ?? undefined} actions={<Tag tone={open ? "success" : "neutral"}>{open ? "Aberta" : "Encerrada"}</Tag>}>
                  {mine ? (
                    <p className="text-sm">Você votou em <strong>{p.poll_options.find((o) => o.id === mine)?.label}</strong>.</p>
                  ) : open ? (
                    <ActionForm action={votePollAction}>
                      <input type="hidden" name="pollId" value={p.id} />
                      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                        <legend className="sr-only">Opções</legend>
                        {[...p.poll_options].sort((a, b) => a.position - b.position).map((o) => (<Checkbox key={o.id} type="radio" name="optionId" value={o.id}>{o.label}</Checkbox>))}
                      </fieldset>
                      <div><SubmitButton pendingLabel="Votando…">Votar</SubmitButton></div>
                    </ActionForm>
                  ) : <p className="text-sm muted">Votação encerrada.</p>}
                  {p.closes_at && <p className="text-xs muted" style={{ marginTop: 12 }}>Encerra em {formatDate(p.closes_at)}</p>}
                </Panel>
              );
            })}
          </div>
        )}
      </DataView>
    </>
  );
}
