import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageIntro, Panel, TimelineList } from "@/components/data-display";
import { StateMessage } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { ActionForm } from "@/components/ui/action-form";
import { TextArea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { LOCATION_PRECISION_LABEL, REQUEST_KIND_LABEL, REQUEST_STATUS_LABEL, canTransition } from "@/domain/requests";
import { formatBytes, formatDateTime } from "@/lib/formatting";
import { EVENT_LABEL, REQUEST_STATUS_TONE } from "@/features/citizen/status";
import { addComplementAction, cancelRequestAction, deleteDraftAction, submitDraftAction } from "@/server/actions/citizen";
import { requireCitizen } from "@/server/auth/guards";
import { getMyRequest } from "@/server/repositories/citizen";

export default async function RequestDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ enviado?: string; aviso?: string; erro?: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const guard = await requireCitizen(`/cidadao/protocolos/${id}`);
  if (!guard.ok) return null;
  const sp = await searchParams;
  const res = await getMyRequest(guard.viewer.userId, id);
  if (res.state === "empty") notFound();
  if (res.state !== "ok") return <StateMessage kind={res.state} />;
  const r = res.data;
  const events = [...r.service_request_events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const messages = [...r.service_request_messages].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const canComplement = !["draft", "closed", "rejected", "cancelled"].includes(r.status);
  const canCancel = canTransition(r.status, "cancelled", "citizen") && r.status !== "draft";

  return (
    <>
      <PageIntro eyebrow={REQUEST_KIND_LABEL[r.kind]} title={r.title}
        description={r.protocol_number ? `Protocolo ${r.protocol_number} · ${r.service_categories?.name ?? ""}` : "Rascunho — ainda não enviado, sem número de protocolo."}
        actions={<Tag tone={REQUEST_STATUS_TONE[r.status]}>{REQUEST_STATUS_LABEL[r.status]}</Tag>} />
      {sp.enviado && r.protocol_number && <Alert tone="success" live title={`Solicitação registrada: ${r.protocol_number}`}>O registro foi gravado e você receberá avisos a cada mudança de situação.</Alert>}
      {sp.aviso === "rascunho" && r.status === "draft" && <Alert tone="info" live>Rascunho salvo. Ele só vira protocolo quando você enviar.</Alert>}
      {sp.erro === "envio" && <Alert tone="danger" live>Não foi possível enviar agora. O rascunho foi mantido.</Alert>}
      {r.status === "waiting_citizen" && <Alert tone="warning" title="A equipe precisa de um complemento">Responda abaixo; a solicitação volta para andamento quando você enviar.</Alert>}

      <div className="grid-2">
        <div className="stack" style={{ gap: 12 }}>
          <Panel title="Detalhes">
            <div className="stack">
              <p style={{ whiteSpace: "pre-wrap" }}>{r.description}</p>
              <dl className="meta-list">
                <div><dt>Localização</dt><dd>{r.location_precision === "none" ? "Não informada" : `${r.location_text ?? ""} (${LOCATION_PRECISION_LABEL[r.location_precision].toLowerCase()})`}</dd></div>
                <div><dt>Criada em</dt><dd>{formatDateTime(r.created_at)}</dd></div>
                {r.submitted_at && <div><dt>Enviada em</dt><dd>{formatDateTime(r.submitted_at)}</dd></div>}
                {r.kind === "urban_report" && <div><dt>Exibição pública</dt><dd>{r.public_visibility ? "Permitida (sem dados pessoais)" : "Não"}</dd></div>}
              </dl>
              {r.service_request_attachments.length > 0 && (
                <ul className="file-list">
                  {r.service_request_attachments.map((a) => (
                    <li key={a.id} className="file-item">
                      <Icon name={a.mime_type === "application/pdf" ? "doc" : "paperclip"} />
                      <span><strong className="text-sm">{a.original_name}</strong><span className="field-hint" style={{ display: "block" }}>{formatBytes(a.size_bytes)}</span></span>
                      <a className="btn btn-outline btn-sm" href={`/api/anexos?path=${encodeURIComponent(a.storage_path)}`} target="_blank" rel="noopener noreferrer">Abrir</a>
                    </li>
                  ))}
                </ul>
              )}
              {r.status === "draft" && (
                <div className="row">
                  <form action={submitDraftAction}><input type="hidden" name="requestId" value={r.id} /><SubmitButton icon="check" pendingLabel="Enviando…">Enviar solicitação</SubmitButton></form>
                  <form action={deleteDraftAction}><input type="hidden" name="requestId" value={r.id} /><SubmitButton variant="quiet">Excluir rascunho</SubmitButton></form>
                </div>
              )}
            </div>
          </Panel>

          <Panel title="Conversa com a equipe" description="Somente mensagens compartilhadas com você. Anotações internas da equipe não aparecem aqui.">
            <div className="stack">
              {messages.length ? (
                <ul className="divider-list">
                  {messages.map((m) => (
                    <li key={m.id}>
                      <span className="row"><Tag tone={m.author_role === "staff" ? "accent" : "neutral"} plain>{m.author_role === "staff" ? "Equipe" : "Você"}</Tag><span className="text-xs muted">{formatDateTime(m.created_at)}</span></span>
                      <p className="text-sm" style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{m.body}</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm muted">Nenhuma mensagem até agora.</p>}
              {canComplement && (
                <ActionForm action={addComplementAction} resetOnSuccess>
                  <input type="hidden" name="requestId" value={r.id} />
                  <TextArea id="body" name="body" label={r.status === "waiting_citizen" ? "Seu complemento" : "Enviar mensagem"} rows={3} maxLength={4000} />
                  <div><SubmitButton pendingLabel="Enviando…">Enviar</SubmitButton></div>
                </ActionForm>
              )}
            </div>
          </Panel>
        </div>

        <div className="stack" style={{ gap: 12 }}>
          <Panel title="Histórico">
            <TimelineList items={events.map((e, i) => ({
              id: e.id,
              title: e.event_type === "status_changed" && e.to_status ? `${EVENT_LABEL[e.event_type]}: ${REQUEST_STATUS_LABEL[e.to_status]}` : EVENT_LABEL[e.event_type] ?? e.event_type,
              time: formatDateTime(e.created_at),
              body: e.reason,
              current: i === events.length - 1,
            }))} />
          </Panel>
          {canCancel && (
            <Panel title="Cancelar solicitação" tone="muted">
              <ActionForm action={cancelRequestAction}>
                <input type="hidden" name="requestId" value={r.id} />
                <TextArea id="reason" name="reason" label="Motivo" rows={2} maxLength={500} hint="O motivo fica registrado no histórico." />
                <div><SubmitButton variant="danger" pendingLabel="Cancelando…">Cancelar solicitação</SubmitButton></div>
              </ActionForm>
            </Panel>
          )}
          <Link className="btn btn-quiet" href="/cidadao/protocolos"><Icon name="back" size="sm" />Voltar aos protocolos</Link>
        </div>
      </div>
    </>
  );
}
