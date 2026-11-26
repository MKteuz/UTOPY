import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectField, TextArea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatDateTime } from "@/lib/formatting";
import { updateOmbudsmanAction } from "@/server/actions/staff";
import { can, requireStaff } from "@/server/auth/guards";
import { runList } from "@/server/repositories/query";

const KIND: Record<string, string> = { complaint: "Reclamação", report: "Denúncia", suggestion: "Sugestão", praise: "Elogio", request: "Solicitação" };
const STATUS: Record<string, string> = { submitted: "Registrada", in_analysis: "Em análise", forwarded: "Encaminhada", answered: "Respondida", closed: "Encerrada" };

export default async function OmbudsmanAdmin() {
  const guard = await requireStaff("/gestao/ouvidoria", "ombudsman.read");
  if (!guard.ok) return null;
  const reports = await runList<{ id: string; protocol_number: string; kind: string; subject: string; description: string; status: string; created_at: string; ombudsman_events: { id: number; event_type: string; body: string | null; created_at: string; visible_to_reporter: boolean }[] }>((db) =>
    db.from("ombudsman_reports").select("id, protocol_number, kind, subject, description, status, created_at, ombudsman_events(id, event_type, body, created_at, visible_to_reporter)").order("created_at", { ascending: false }).limit(50));
  const handle = can(guard.viewer, "ombudsman.handle");
  return (
    <>
      <PageIntro title="Ouvidoria" description="Fluxo restrito e separado do atendimento. Procedimentos e prazos oficiais pendentes de definição institucional." />
      <DataView result={reports} empty="Nenhuma manifestação registrada.">
        {(rows) => (
          <div className="stack">
            {rows.map((r) => (
              <Panel key={r.id} title={`${r.protocol_number} — ${r.subject}`} actions={<span className="row"><Tag plain>{KIND[r.kind]}</Tag><Tag tone="info">{STATUS[r.status]}</Tag></span>}>
                <div className="grid-2-even">
                  <div className="stack-sm">
                    <p className="text-sm" style={{ whiteSpace: "pre-wrap" }}>{r.description}</p>
                    <p className="text-xs muted">Registrada em {formatDateTime(r.created_at)}</p>
                    <ul className="divider-list">{r.ombudsman_events.filter((e) => e.body).map((e) => (<li key={e.id} className="text-sm"><Tag plain>{e.visible_to_reporter ? "Resposta" : "Interno"}</Tag> {e.body}</li>))}</ul>
                  </div>
                  {handle && (
                    <ActionForm action={updateOmbudsmanAction} resetOnSuccess>
                      <input type="hidden" name="reportId" value={r.id} />
                      <SelectField id={`st-${r.id}`} name="status" label="Situação" defaultValue={r.status === "submitted" ? "in_analysis" : r.status} options={["in_analysis", "forwarded", "answered", "closed"].map((s) => ({ value: s, label: STATUS[s]! }))} />
                      <TextArea id={`bd-${r.id}`} name="body" label="Registro" optional rows={3} maxLength={8000} />
                      <Checkbox name="visible">Compartilhar este registro com o manifestante</Checkbox>
                      <div><SubmitButton size="sm">Salvar</SubmitButton></div>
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
