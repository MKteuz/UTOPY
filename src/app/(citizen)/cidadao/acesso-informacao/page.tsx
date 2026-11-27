import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { INFORMATION_REQUEST_STATUS_LABEL, type InformationRequestStatus } from "@/domain/status";
import { formatDate, formatDateTime } from "@/lib/formatting";
import { createInformationRequestAction } from "@/server/actions/citizen";
import { requireCitizen } from "@/server/auth/guards";
import { listMyInformationRequests } from "@/server/repositories/citizen";

export default async function InformationRequestPage() {
  const guard = await requireCitizen("/cidadao/acesso-informacao");
  if (!guard.ok) return null;
  const mine = await listMyInformationRequests(guard.viewer.userId);
  return (
    <>
      <PageIntro eyebrow="LAI / e-SIC" title="Acesso à informação" description="Peça informações públicas da administração. É um processo próprio, diferente de reclamações e de solicitações de serviço." />
      <Alert tone="warning" title="Prazos e recursos ainda não configurados">
        Prazos legais, instâncias de recurso e responsáveis pelo e-SIC dependem de validação do município. O Utopy não informa prazos até que sejam oficialmente definidos.
      </Alert>
      <div className="grid-2">
        <Panel title="Novo pedido">
          <ActionForm action={createInformationRequestAction} resetOnSuccess>
            <TextField id="subject" name="subject" label="Assunto" maxLength={160} />
            <TextArea id="description" name="description" label="Qual informação você deseja?" rows={6} maxLength={5000} hint="Seja objetivo: período, órgão e tipo de documento ajudam. Não é preciso justificar o pedido." />
            <SelectField id="format" name="format" label="Como prefere receber" options={[{ value: "digital", label: "Pelo Utopy (digital)" }, { value: "in_person", label: "Presencialmente" }]} />
            <div><SubmitButton pendingLabel="Registrando…">Registrar pedido</SubmitButton></div>
          </ActionForm>
        </Panel>
        <Panel title="Meus pedidos">
          <DataView result={mine} empty="Você ainda não fez pedidos de informação.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((r) => {
                  const answers = r.information_request_events.filter((e) => e.event_type === "answer" && e.body);
                  return (
                    <li key={r.id} className="stack-sm">
                      <span className="row-between"><strong className="text-sm">{r.protocol_number}</strong><Tag tone={r.status === "answered" ? "success" : r.status === "denied" ? "danger" : "info"}>{INFORMATION_REQUEST_STATUS_LABEL[r.status as InformationRequestStatus]}</Tag></span>
                      <span>{r.subject}</span>
                      <span className="text-xs muted">Registrado em {formatDate(r.created_at)}</span>
                      {answers.map((a) => (<div key={a.id} className="alert alert-success"><div><strong>Resposta · {formatDateTime(a.created_at)}</strong><p style={{ whiteSpace: "pre-wrap" }}>{a.body}</p></div></div>))}
                    </li>
                  );
                })}
              </ul>
            )}
          </DataView>
        </Panel>
      </div>
    </>
  );
}
