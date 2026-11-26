import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageIntro, Panel } from "@/components/data-display";
import { StateMessage } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextArea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatRelative, initials } from "@/lib/formatting";
import { addCommentAction, deleteOwnContentAction, reportContentAction } from "@/server/actions/citizen";
import { requireCitizen } from "@/server/auth/guards";
import { authorNames, getPublicProposal, listProposalComments } from "@/server/repositories/participation";

const REASONS = [
  { value: "personal_data", label: "Expõe dados pessoais" }, { value: "offensive", label: "Ofensivo ou discriminatório" },
  { value: "spam", label: "Spam ou propaganda" }, { value: "misinformation", label: "Informação enganosa" }, { value: "other", label: "Outro motivo" },
];

export default async function ProposalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const guard = await requireCitizen(`/cidadao/participacao/${id}`);
  if (!guard.ok) return null;
  const [proposal, comments] = await Promise.all([getPublicProposal(id), listProposalComments(id)]);
  if (proposal.state === "empty") notFound();
  if (proposal.state !== "ok") return <StateMessage kind={proposal.state} />;
  const p = proposal.data;
  const list = comments.state === "ok" ? comments.data : [];
  const names = await authorNames(list.map((c) => c.author_id));
  const roots = list.filter((c) => !c.parent_id);
  const replies = (pid: string) => list.filter((c) => c.parent_id === pid);
  const me = guard.viewer.userId;

  const Comment = ({ c, depth }: { c: (typeof list)[number]; depth: number }) => (
    <li style={{ marginLeft: depth ? 28 : 0 }} className="stack-sm">
      <span className="row"><span className="avatar" style={{ width: 30, height: 30, fontSize: 11 }} aria-hidden="true">{initials(names.get(c.author_id))}</span><strong className="text-sm">{names.get(c.author_id)}</strong><span className="text-xs muted">{formatRelative(c.created_at)}{c.edited_at ? " · editado" : ""}</span></span>
      <p className="text-sm" style={{ whiteSpace: "pre-wrap" }}>{c.body}</p>
      <span className="row">
        {c.author_id === me ? (
          <form action={deleteOwnContentAction}><input type="hidden" name="type" value="comment" /><input type="hidden" name="id" value={c.id} /><SubmitButton variant="quiet" size="sm">Excluir</SubmitButton></form>
        ) : (
          <details><summary className="btn btn-quiet btn-sm" style={{ listStyle: "none" }}><Icon name="flag" size="sm" />Denunciar</summary>
            <ActionForm action={reportContentAction} className="stack-sm">
              <input type="hidden" name="targetType" value="comment" /><input type="hidden" name="targetId" value={c.id} />
              <SelectField id={`r-${c.id}`} name="reason" label="Motivo" options={REASONS} />
              <div><SubmitButton size="sm" variant="secondary">Enviar denúncia</SubmitButton></div>
            </ActionForm>
          </details>
        )}
        {depth === 0 && (
          <details><summary className="btn btn-quiet btn-sm" style={{ listStyle: "none" }}><Icon name="message" size="sm" />Responder</summary>
            <ActionForm action={addCommentAction} resetOnSuccess className="stack-sm">
              <input type="hidden" name="proposalId" value={p.id} /><input type="hidden" name="parentId" value={c.id} />
              <TextArea id={`reply-${c.id}`} name="body" label="Sua resposta" rows={2} maxLength={1000} />
              <div><SubmitButton size="sm">Responder</SubmitButton></div>
            </ActionForm>
          </details>
        )}
      </span>
      {depth === 0 && replies(c.id).length > 0 && <ul className="stack" style={{ listStyle: "none" }}>{replies(c.id).map((r) => <Comment key={r.id} c={r} depth={1} />)}</ul>}
    </li>
  );

  return (
    <>
      <PageIntro eyebrow={p.topic_name} title={p.title} description={`${p.author_name} · ${formatRelative(p.created_at)} · ${p.support_count} apoios`} />
      <div className="grid-2">
        <Panel title="Proposta">
          <div className="stack">
            <p><strong>Problema:</strong> {p.problem}</p>
            <p><strong>Proposta:</strong> {p.proposal}</p>
            {p.beneficiaries && <p className="text-sm muted">Beneficiados: {p.beneficiaries}</p>}
            {p.official_response && <div className="alert alert-success"><Icon name="check" /><div><strong>Resposta da administração</strong><p>{p.official_response}</p></div></div>}
            {p.author_id === me && <form action={deleteOwnContentAction}><input type="hidden" name="type" value="proposal" /><input type="hidden" name="id" value={p.id} /><SubmitButton variant="quiet" size="sm">Excluir minha proposta</SubmitButton></form>}
          </div>
        </Panel>
        <Panel title={`Comentários (${p.comment_count})`}>
          <div className="stack">
            <ActionForm action={addCommentAction} resetOnSuccess>
              <input type="hidden" name="proposalId" value={p.id} />
              <TextArea id="comment" name="body" label="Seu comentário" rows={3} maxLength={1000} hint="Seja respeitoso. Não publique dados pessoais." />
              <div><SubmitButton pendingLabel="Publicando…">Comentar</SubmitButton></div>
            </ActionForm>
            {roots.length ? <ul className="stack" style={{ listStyle: "none" }}>{roots.map((c) => <Comment key={c.id} c={c} depth={0} />)}</ul> : <p className="text-sm muted">Seja a primeira pessoa a comentar.</p>}
          </div>
        </Panel>
      </div>
      <Link className="btn btn-quiet" href="/cidadao/participacao"><Icon name="back" size="sm" />Voltar</Link>
    </>
  );
}
