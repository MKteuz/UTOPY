import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageIntro, Panel } from "@/components/data-display";
import { StateMessage } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatDate, formatInteger } from "@/lib/formatting";
import { PUBLICATION_STATUS_LABEL, type PublicationStatus } from "@/domain/status";
import { POLL_PHASE_LABEL, THEMES, THEME_LABEL, percentages, pollPhase } from "@/domain/themes";
import { addPollOptionAction, setPollStatusAction, updatePollAction, updatePollOptionAction } from "@/server/actions/engagement";
import { requireStaff } from "@/server/auth/guards";
import { runList, runOne } from "@/server/repositories/query";

type Poll = {
  id: string; title: string; description: string | null; context: string | null; category: string; status: string;
  opens_at: string | null; closes_at: string | null; results_public: boolean; is_featured: boolean;
  poll_options: { id: string; label: string; position: number }[];
};
/** datetime-local no horário de Brasília (UTC−3, sem horário de verão desde 2019). */
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 16) : "");

export default async function ManagePollPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const guard = await requireStaff(`/gestao/enquetes/${id}`, "polls.manage");
  if (!guard.ok) return null;
  const [poll, results, byDay] = await Promise.all([
    runOne<Poll>((db) => db.from("polls").select("id, title, description, context, category, status, opens_at, closes_at, results_public, is_featured, poll_options(id, label, position)").eq("id", id).maybeSingle()),
    runList<{ poll_id: string; option_id: string; votes: number }>((db) => db.rpc("poll_results_overview")),
    runList<{ day: string; votes: number }>((db) => db.rpc("poll_votes_by_day", { p_poll: id })),
  ]);
  if (poll.state === "empty") notFound();
  if (poll.state !== "ok") return <StateMessage kind={poll.state} />;
  const p = poll.data;
  const options = [...p.poll_options].sort((a, b) => a.position - b.position);
  const counts = new Map(results.state === "ok" ? results.data.filter((r) => r.poll_id === id).map((r) => [r.option_id, Number(r.votes)]) : []);
  const votes = options.map((o) => counts.get(o.id) ?? 0);
  const total = votes.reduce((a, b) => a + b, 0);
  const pct = percentages(votes);
  const locked = total > 0;
  const phase = pollPhase(p);

  return (
    <>
      <PageIntro eyebrow="Enquete" title={p.title}
        description={`${PUBLICATION_STATUS_LABEL[p.status as PublicationStatus]} · ${POLL_PHASE_LABEL[phase]} · ${formatInteger(total)} ${total === 1 ? "voto" : "votos"}`}
        actions={<Link className="btn btn-quiet" href="/gestao/enquetes"><Icon name="back" size="sm" />Voltar</Link>} />
      <div className="grid-2">
        <Panel title="Votos reais" description="Contagem agregada direto do banco. Ninguém, nem a gestão, vê em quem cada pessoa votou.">
          <ul className="poll-results">
            {options.map((o, i) => (
              <li key={o.id} className="poll-result">
                <div className="poll-result-head"><strong>{o.label}</strong><span>{pct[i]}% · {formatInteger(votes[i]!)}</span></div>
                <div className="poll-bar"><span style={{ width: `${pct[i]}%` }} /></div>
              </li>
            ))}
          </ul>
          <h3 style={{ fontSize: "var(--text-md)", marginTop: 18 }}>Votos por dia</h3>
          {byDay.state === "ok" ? (
            <ul className="divider-list text-sm">{byDay.data.map((d) => <li key={d.day} className="row-between"><span>{formatDate(d.day)}</span><span>{formatInteger(Number(d.votes))}</span></li>)}</ul>
          ) : <p className="text-sm muted">Nenhum voto registrado ainda.</p>}
        </Panel>
        <Panel title="Situação">
          <div className="stack">
            <span className="row"><Tag tone={p.status === "published" ? "success" : "neutral"}>{PUBLICATION_STATUS_LABEL[p.status as PublicationStatus]}</Tag><Tag>{POLL_PHASE_LABEL[phase]}</Tag></span>
            <div className="row">
              {p.status !== "published" && <StatusButton id={id} op="publish" label="Publicar" />}
              {p.status === "published" && phase === "open" && <StatusButton id={id} op="close_now" label="Encerrar agora" variant="danger" />}
              {p.status === "published" && !locked && <StatusButton id={id} op="draft" label="Voltar para rascunho" variant="outline" />}
              {p.status !== "archived" && <StatusButton id={id} op="archive" label="Arquivar" variant="quiet" />}
            </div>
            <p className="text-xs muted">Encerrar mantém os votos e move a enquete para o histórico público. Arquivar retira a enquete das páginas públicas.</p>
          </div>
        </Panel>
      </div>
      <div className="grid-2-even">
        <Panel title="Editar enquete">
          <ActionForm action={updatePollAction}>
            <input type="hidden" name="pollId" value={id} />
            <TextField id="title" name="title" label="Pergunta" maxLength={160} defaultValue={p.title} />
            <TextField id="description" name="description" label="Título curto" optional maxLength={160} defaultValue={p.description ?? ""} />
            <SelectField id="category" name="category" label="Categoria" defaultValue={p.category} options={THEMES.map((t) => ({ value: t, label: THEME_LABEL[t] }))} />
            <TextArea id="context" name="context" label="Contexto e fontes" optional rows={4} maxLength={1500} defaultValue={p.context ?? ""} />
            <TextField id="opensAt" name="opensAt" type="datetime-local" label="Abertura" defaultValue={toLocal(p.opens_at)} />
            <TextField id="closesAt" name="closesAt" type="datetime-local" label="Encerramento" defaultValue={toLocal(p.closes_at)} />
            <Checkbox name="resultsPublic" defaultChecked={p.results_public}>Mostrar resultados parciais ao público</Checkbox>
            <Checkbox name="featured" defaultChecked={p.is_featured}>Destacar na página inicial</Checkbox>
            <div><SubmitButton pendingLabel="Salvando…">Salvar</SubmitButton></div>
          </ActionForm>
        </Panel>
        <Panel title="Alternativas" description={locked ? "Travadas: a enquete já recebeu votos." : "Podem ser editadas até o primeiro voto."}>
          <ul className="stack" style={{ listStyle: "none" }}>
            {options.map((o) => (
              <li key={o.id}>
                {locked ? <p className="text-sm">{o.label}</p> : (
                  <ActionForm action={updatePollOptionAction} className="row">
                    <input type="hidden" name="pollId" value={id} /><input type="hidden" name="optionId" value={o.id} />
                    <TextField id={`o-${o.id}`} name="label" label="Texto" maxLength={120} defaultValue={o.label} />
                    <SubmitButton size="sm" variant="outline">Salvar</SubmitButton>
                    <SubmitButton size="sm" variant="quiet" name="remove" value="true">Remover</SubmitButton>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
          {!locked && (
            <ActionForm action={addPollOptionAction} resetOnSuccess className="row">
              <input type="hidden" name="pollId" value={id} />
              <TextField id="newOption" name="label" label="Nova alternativa" maxLength={120} />
              <SubmitButton size="sm">Adicionar</SubmitButton>
            </ActionForm>
          )}
        </Panel>
      </div>
    </>
  );
}

function StatusButton({ id, op, label, variant = "primary" }: { id: string; op: string; label: string; variant?: "primary" | "outline" | "danger" | "quiet" }) {
  return (
    <ActionForm action={setPollStatusAction} className="row">
      <input type="hidden" name="pollId" value={id} /><input type="hidden" name="op" value={op} />
      <SubmitButton size="sm" variant={variant}>{label}</SubmitButton>
    </ActionForm>
  );
}
