import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PublicPage } from "@/components/layouts/public-page";
import { StateMessage } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextArea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { ShareButton } from "@/components/ui/share-button";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatInteger, formatRelative, initials } from "@/lib/formatting";
import { PROPOSAL_STATUS_LABEL, type ProposalStatus } from "@/domain/status";
import { addCommentAction, reportContentAction, toggleSupportAction } from "@/server/actions/citizen";
import { getParticipant } from "@/server/auth/participant";
import { listMyProposalSupports } from "@/server/repositories/engagement";
import { authorNames, getPublicProposal, listProposalComments } from "@/server/repositories/participation";

const REASONS = [
  { value: "personal_data", label: "Expõe dados pessoais" }, { value: "offensive", label: "Ofensivo ou discriminatório" },
  { value: "spam", label: "Spam ou propaganda" }, { value: "misinformation", label: "Informação enganosa" }, { value: "other", label: "Outro motivo" },
];

function ReportForm({ type, id }: { type: "proposal" | "comment"; id: string }) {
  return (
    <details><summary className="btn btn-quiet btn-sm" style={{ listStyle: "none" }}><Icon name="flag" size="sm" />Denunciar</summary>
      <ActionForm action={reportContentAction} className="stack-sm">
        <input type="hidden" name="targetType" value={type} /><input type="hidden" name="targetId" value={id} />
        <SelectField id={`r-${id}`} name="reason" label="Motivo" options={REASONS} />
        <div><SubmitButton size="sm" variant="secondary">Enviar denúncia</SubmitButton></div>
      </ActionForm>
    </details>
  );
}

export default async function PublicProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [proposal, comments, who] = await Promise.all([getPublicProposal(id), listProposalComments(id), getParticipant()]);
  const crumbs = [{ href: "/participacao", label: "Participação" }];
  if (proposal.state === "empty") notFound();
  if (proposal.state !== "ok") return <PublicPage title="Proposta" crumbs={crumbs}><StateMessage kind={proposal.state} /></PublicPage>;
  const p = proposal.data;
  const list = comments.state === "ok" ? comments.data : [];
  const [names, supports] = await Promise.all([
    authorNames(list.map((c) => c.author_id)),
    who.userId ? listMyProposalSupports(who.userId) : Promise.resolve(null),
  ]);
  const supported = supports?.state === "ok" && supports.data.some((s) => s.proposal_id === p.id);
  const isAuthor = who.userId === p.author_id;
  const canSupport = who.state === "citizen" && !isAuthor && ["published", "under_review"].includes(p.status);
  const canComment = who.state === "citizen" && ["published", "under_review", "answered"].includes(p.status);
  const roots = list.filter((c) => !c.parent_id);
  const replies = (pid: string) => list.filter((c) => c.parent_id === pid);
  const loginHref = `/entrar?next=${encodeURIComponent(`/participacao/${p.id}`)}`;

  const Comment = ({ c, depth }: { c: (typeof list)[number]; depth: number }) => (
    <li style={{ marginLeft: depth ? 28 : 0 }} className="stack-sm">
      <span className="row"><span className="avatar" style={{ width: 30, height: 30, fontSize: 11 }} aria-hidden="true">{initials(names.get(c.author_id))}</span><strong className="text-sm">{names.get(c.author_id)}</strong><span className="text-xs muted">{formatRelative(c.created_at)}{c.edited_at ? " · editado" : ""}</span></span>
      <p className="text-sm" style={{ whiteSpace: "pre-wrap" }}>{c.body}</p>
      {who.state === "citizen" && c.author_id !== who.userId && <ReportForm type="comment" id={c.id} />}
      {depth === 0 && replies(c.id).length > 0 && <ul className="stack" style={{ listStyle: "none" }}>{replies(c.id).map((r) => <Comment key={r.id} c={r} depth={1} />)}</ul>}
    </li>
  );

  return (
    <PublicPage title={p.title} crumbs={crumbs}
      lead={`${p.author_name} · ${formatRelative(p.created_at)}${p.neighborhood ? ` · ${p.neighborhood}` : ""}`}
      aside={<span className="row"><Tag plain>{p.topic_name}</Tag><Tag tone={p.status === "answered" ? "success" : p.status === "under_review" ? "info" : "neutral"}>{PROPOSAL_STATUS_LABEL[p.status as ProposalStatus]}</Tag></span>}>
      <div className="grid-2">
        <article className="panel stack">
          <p><strong>Problema:</strong> {p.problem}</p>
          <p><strong>Proposta:</strong> {p.proposal}</p>
          {p.beneficiaries && <p className="text-sm muted">Quem se beneficia: {p.beneficiaries}</p>}
          {p.official_response && <div className="alert alert-success"><Icon name="check" /><div><strong>Resposta registrada pela gestão</strong><p>{p.official_response}</p></div></div>}
          <div className="row">
            <span className="row text-sm" style={{ gap: 6 }}><Icon name="heart" size="sm" /><strong>{formatInteger(p.support_count)}</strong> {p.support_count === 1 ? "apoio" : "apoios"}</span>
            {canSupport && (
              <form action={toggleSupportAction}>
                <input type="hidden" name="proposalId" value={p.id} /><input type="hidden" name="supported" value={String(supported)} />
                <SubmitButton size="sm" variant={supported ? "secondary" : "primary"} pendingLabel="Salvando…">{supported ? "Retirar apoio" : "Apoiar esta ideia"}</SubmitButton>
              </form>
            )}
            {who.state === "anonymous" && <Link className="btn btn-primary btn-sm" href={loginHref}>Entrar para apoiar</Link>}
            {isAuthor && <span className="text-xs muted">Autores não apoiam a própria proposta.</span>}
          </div>
          <div className="row">
            <ShareButton path={`/participacao/${p.id}`} title={p.title} />
            {who.state === "citizen" && !isAuthor && <ReportForm type="proposal" id={p.id} />}
          </div>
          <p className="text-xs muted">Propostas são publicadas pela comunidade e moderadas. Elas não são encaminhadas automaticamente à Prefeitura.</p>
        </article>
        <section className="panel" aria-labelledby="comentarios">
          <div className="panel-head"><div><h2 id="comentarios">Comentários ({formatInteger(p.comment_count)})</h2><p>Comentários com denúncia são revisados pela moderação.</p></div></div>
          <div className="stack">
            {canComment ? (
              <ActionForm action={addCommentAction} resetOnSuccess>
                <input type="hidden" name="proposalId" value={p.id} />
                <TextArea id="comment" name="body" label="Seu comentário" rows={3} maxLength={1000} hint="Seja respeitoso. Não publique dados pessoais. Seu nome de exibição aparece junto ao comentário." />
                <div><SubmitButton pendingLabel="Publicando…">Comentar</SubmitButton></div>
              </ActionForm>
            ) : who.state === "anonymous" ? <p className="text-sm"><Link className="link" href={loginHref}>Entre</Link> para comentar.</p> : null}
            {roots.length ? <ul className="stack" style={{ listStyle: "none" }}>{roots.map((c) => <Comment key={c.id} c={c} depth={0} />)}</ul> : <p className="text-sm muted">Ainda não há comentários.</p>}
          </div>
        </section>
      </div>
      <Link className="btn btn-quiet" href="/participacao"><Icon name="back" size="sm" />Todas as propostas</Link>
    </PublicPage>
  );
}
