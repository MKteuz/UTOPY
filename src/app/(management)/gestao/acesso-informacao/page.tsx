import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextArea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { INFORMATION_REQUEST_STATUS_LABEL, type InformationRequestStatus } from "@/domain/status";
import { formatDateTime } from "@/lib/formatting";
import { respondInformationRequestAction } from "@/server/actions/staff";
import { can, requireStaff } from "@/server/auth/guards";
import { runList } from "@/server/repositories/query";

export default async function LaiAdmin() {
  const guard = await requireStaff("/gestao/acesso-informacao", "information_requests.read");
  if (!guard.ok) return null;
  const rows = await runList<{ id: string; protocol_number: string; subject: string; description: string; preferred_format: string; status: string; created_at: string; due_at: string | null }>((db) =>
    db.from("information_requests").select("id, protocol_number, subject, description, preferred_format, status, created_at, due_at").order("created_at", { ascending: false }).limit(50));
  const handle = can(guard.viewer, "information_requests.handle");
  return (
    <>
      <PageIntro eyebrow="LAI / e-SIC" title="Pedidos de acesso à informação" description="Processo próprio, com histórico e respostas registradas. Dados do solicitante restritos a esta equipe." />
      <Alert tone="warning">Prazos legais, prorrogações e instâncias recursais não estão configurados. O campo de prazo permanece vazio até validação normativa do município.</Alert>
      <DataView result={rows} empty="Nenhum pedido registrado.">
        {(list) => (
          <div className="stack">
            {list.map((r) => (
              <Panel key={r.id} title={`${r.protocol_number} — ${r.subject}`} actions={<Tag tone="info">{INFORMATION_REQUEST_STATUS_LABEL[r.status as InformationRequestStatus]}</Tag>}>
                <div className="grid-2-even">
                  <div className="stack-sm">
                    <p className="text-sm" style={{ whiteSpace: "pre-wrap" }}>{r.description}</p>
                    <p className="text-xs muted">Registrado em {formatDateTime(r.created_at)} · Formato: {r.preferred_format === "digital" ? "digital" : "presencial"} · Prazo: {r.due_at ? formatDateTime(r.due_at) : "não configurado"}</p>
                  </div>
                  {handle && r.status !== "closed" && (
                    <ActionForm action={respondInformationRequestAction}>
                      <input type="hidden" name="requestId" value={r.id} />
                      <SelectField id={`s-${r.id}`} name="status" label="Situação" options={(["in_analysis", "answered", "partially_answered", "denied", "closed"] as const).map((s) => ({ value: s, label: INFORMATION_REQUEST_STATUS_LABEL[s] }))} />
                      <TextArea id={`b-${r.id}`} name="body" label="Resposta ao solicitante" optional rows={4} maxLength={8000} hint="Obrigatória para respondido, parcialmente respondido e negado." />
                      <div><SubmitButton size="sm">Registrar</SubmitButton></div>
                    </ActionForm>
                  )}
                </div>
              </Panel>
            ))}
          </div>
        )}
      </DataView>
    </>
  );
}
