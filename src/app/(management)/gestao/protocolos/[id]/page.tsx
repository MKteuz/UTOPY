import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageIntro, Panel, TimelineList } from "@/components/data-display";
import { StateMessage } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { LOCATION_PRECISION_LABEL, REQUEST_KIND_LABEL, REQUEST_STATUS_LABEL, nextStatuses, requiresReason } from "@/domain/requests";
import { formatBytes, formatDateTime } from "@/lib/formatting";
import { EVENT_LABEL, REQUEST_STATUS_TONE } from "@/features/citizen/status";
import { PRIORITY_LABEL } from "@/features/staff/queue-table";
import { addInternalNoteAction, assignRequestAction, postPublicMessageAction, setPriorityAction, transitionRequestAction } from "@/server/actions/staff";
import { can, requireStaff } from "@/server/auth/guards";
import { getStaffRequest, listDepartments } from "@/server/repositories/staff";

export default async function StaffRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const guard = await requireStaff(`/gestao/protocolos/${id}`, "requests.read");
  if (!guard.ok) return null;
  const v = guard.viewer;
  const [res, departments] = await Promise.all([getStaffRequest(id), listDepartments()]);
  // Fora do escopo, o RLS não retorna a linha: tratamos como inexistente (sem vazar a existência).
  if (res.state === "empty") notFound();
  if (res.state !== "ok") return <StateMessage kind={res.state} />;
  const r = res.data;
  const options = nextStatuses(r.status, "staff");
  const events = [...r.service_request_events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const closed = ["closed", "rejected", "cancelled"].includes(r.status);

  return (
    <>
      <PageIntro eyebrow={`${REQUEST_KIND_LABEL[r.kind]} · ${r.service_categories?.name ?? ""}`} title={`${r.protocol_number} — ${r.title}`}
        actions={<span className="row"><Tag tone={REQUEST_STATUS_TONE[r.status]}>{REQUEST_STATUS_LABEL[r.status]}</Tag><Tag plain>Prioridade: {PRIORITY_LABEL[r.priority]}</Tag></span>} />
      <div className="grid-2">
        <div className="stack" style={{ gap: 12 }}>
          <Panel title="Solicitação">
            <div className="stack">
              <p style={{ whiteSpace: "pre-wrap" }}>{r.description}</p>
              <dl className="meta-list">
                <div><dt>Departamento</dt><dd>{r.departments?.name ?? "Não definido"}</dd></div>
                <div><dt>Responsável</dt><dd>{r.assigned_to ? (r.assigned_to === v.userId ? "Você" : "Servidor atribuído") : "Ninguém"}</dd></div>
                <div><dt>Localização</dt><dd>{r.location_precision === "none" ? "Não informada" : `${r.location_text ?? ""} (${LOCATION_PRECISION_LABEL[r.location_precision].toLowerCase()})`}</dd></div>
                <div><dt>Enviada em</dt><dd>{r.submitted_at ? formatDateTime(r.submitted_at) : "—"}</dd></div>
              </dl>
              {r.service_request_attachments.length > 0 && (
                <ul className="file-list">
                  {r.service_request_attachments.map((a) => (
                    <li key={a.id} className="file-item"><Icon name="paperclip" /><span className="text-sm">{a.original_name} <span className="muted">· {formatBytes(a.size_bytes)}</span></span>
                      <a className="btn btn-outline btn-sm" href={`/api/anexos?path=${encodeURIComponent(a.storage_path)}`} target="_blank" rel="noopener noreferrer">Abrir</a></li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>

          <Panel title="Conversa com o cidadão" description="Visível para o cidadão. Não registre informações internas aqui.">
            <div className="stack">
              {r.service_request_messages.length ? (
                <ul className="divider-list">
                  {[...r.service_request_messages].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((m) => (
                    <li key={m.id}><span className="row"><Tag plain tone={m.author_role === "staff" ? "accent" : "neutral"}>{m.author_role === "staff" ? "Equipe" : "Cidadão"}</Tag><span className="text-xs muted">{formatDateTime(m.created_at)}</span></span><p className="text-sm" style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{m.body}</p></li>
                  ))}
                </ul>
              ) : <p className="text-sm muted">Sem mensagens.</p>}
              {!closed && can(v, "requests.respond") && (
                <ActionForm action={postPublicMessageAction} resetOnSuccess>
                  <input type="hidden" name="requestId" value={r.id} />
                  <TextArea id="public-body" name="body" label="Resposta ao cidadão" rows={3} maxLength={4000} />
                  <div><SubmitButton pendingLabel="Enviando…">Enviar resposta</SubmitButton></div>
                </ActionForm>
              )}
            </div>
          </Panel>

          {can(v, "requests.internal_notes") && (
            <Panel title="Anotações internas" description="Somente servidores com acesso a este registro. Nunca exibidas ao cidadão." tone="muted">
              <div className="stack">
                {r.service_request_internal_notes.length ? (
                  <ul className="divider-list">{[...r.service_request_internal_notes].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((n) => (
                    <li key={n.id}><span className="text-xs muted">{formatDateTime(n.created_at)}</span><p className="text-sm" style={{ whiteSpace: "pre-wrap" }}>{n.body}</p></li>
                  ))}</ul>
                ) : <p className="text-sm muted">Nenhuma anotação.</p>}
                <ActionForm action={addInternalNoteAction} resetOnSuccess>
                  <input type="hidden" name="requestId" value={r.id} />
                  <TextArea id="note-body" name="body" label="Nova anotação interna" rows={2} maxLength={4000} />
                  <div><SubmitButton variant="secondary" pendingLabel="Salvando…">Salvar anotação</SubmitButton></div>
                </ActionForm>
              </div>
            </Panel>
          )}
        </div>

        <div className="stack" style={{ gap: 12 }}>
          {can(v, "requests.change_status") && (
            <Panel title="Situação">
              {options.length ? (
                <ActionForm action={transitionRequestAction}>
                  <input type="hidden" name="requestId" value={r.id} />
                  <SelectField id="to" name="to" label="Mudar para" options={options.map((s) => ({ value: s, label: REQUEST_STATUS_LABEL[s] }))} />
                  <TextArea id="reason" name="reason" label="Justificativa" optional rows={2} maxLength={1000}
                    hint={`Obrigatória para: ${options.filter(requiresReason).map((s) => REQUEST_STATUS_LABEL[s]).join(", ") || "—"}. Fica visível no histórico do cidadão.`} />
                  <div><SubmitButton pendingLabel="Salvando…">Atualizar situação</SubmitButton></div>
                </ActionForm>
              ) : <p className="text-sm muted">Situação final. Nenhuma transição disponível.</p>}
            </Panel>
          )}
          {!closed && can(v, "requests.assign") && (
            <Panel title="Encaminhar e atribuir">
              <ActionForm action={assignRequestAction}>
                <input type="hidden" name="requestId" value={r.id} />
                {departments.state === "ok" && <SelectField id="departmentId" name="departmentId" label="Departamento" optional placeholder="Manter atual" options={departments.data.filter((d) => d.is_active).map((d) => ({ value: d.id, label: d.name }))} />}
                <SelectField id="assigneeId" name="assigneeId" label="Responsável" optional placeholder="Sem responsável" options={[{ value: v.userId, label: "Atribuir a mim" }]} />
                <TextField id="assign-reason" name="reason" label="Justificativa" maxLength={500} />
                <div><SubmitButton variant="secondary" pendingLabel="Salvando…">Registrar encaminhamento</SubmitButton></div>
              </ActionForm>
            </Panel>
          )}
          {!closed && can(v, "requests.triage") && (
            <Panel title="Prioridade">
              <Alert tone="info">Critérios de prioridade ainda não foram definidos pelo município. Registre a justificativa de cada decisão.</Alert>
              <ActionForm action={setPriorityAction}>
                <input type="hidden" name="requestId" value={r.id} />
                <SelectField id="priority" name="priority" label="Prioridade" defaultValue={r.priority} options={Object.entries(PRIORITY_LABEL).map(([value, label]) => ({ value, label }))} />
                <TextField id="priority-reason" name="reason" label="Justificativa" maxLength={500} />
                <div><SubmitButton variant="secondary" pendingLabel="Salvando…">Salvar prioridade</SubmitButton></div>
              </ActionForm>
            </Panel>
          )}
          <Panel title="Histórico completo">
            <TimelineList items={events.map((e, i) => ({
              id: e.id,
              title: `${e.event_type === "status_changed" && e.to_status ? `${EVENT_LABEL[e.event_type]}: ${REQUEST_STATUS_LABEL[e.to_status]}` : EVENT_LABEL[e.event_type] ?? e.event_type}${e.visible_to_citizen ? "" : " · interno"}`,
              time: formatDateTime(e.created_at), body: e.reason, current: i === events.length - 1,
            }))} />
          </Panel>
          <Link className="btn btn-quiet" href="/gestao/atendimento"><Icon name="back" size="sm" />Voltar à fila</Link>
        </div>
      </div>
    </>
  );
}
