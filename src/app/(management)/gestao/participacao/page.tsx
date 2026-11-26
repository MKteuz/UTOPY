import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatDateTime } from "@/lib/formatting";
import { moderateAction } from "@/server/actions/staff";
import { requireStaff } from "@/server/auth/guards";
import { runList } from "@/server/repositories/query";

const REASON: Record<string, string> = { personal_data: "Dados pessoais", offensive: "Ofensivo", spam: "Spam", misinformation: "Informação enganosa", other: "Outro" };

export default async function ModerationPage() {
  const guard = await requireStaff("/gestao/participacao", "participation.moderate");
  if (!guard.ok) return null;
  const [reports, proposals] = await Promise.all([
    runList<{ id: string; reason: string; details: string | null; created_at: string; proposal_id: string | null; comment_id: string | null; proposals: { title: string } | null; proposal_comments: { body: string } | null }>((db) =>
      db.from("content_reports").select("id, reason, details, created_at, proposal_id, comment_id, proposals(title), proposal_comments(body)").eq("status", "open").order("created_at") as never),
    runList<{ id: string; title: string; status: string; support_count: number; created_at: string }>((db) =>
      db.from("proposals").select("id, title, status, support_count, created_at").is("deleted_at", null).in("status", ["published", "under_review"]).order("support_count", { ascending: false }).limit(20)),
  ]);
  return (
    <>
      <PageIntro title="Moderação da participação" description="Toda ação exige justificativa e fica registrada. Respostas oficiais só por pessoas autorizadas." />
      <div className="grid-2-even">
        <Panel title="Denúncias abertas">
          <DataView result={reports} empty="Nenhuma denúncia pendente.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((r) => {
                  const type = r.proposal_id ? "proposal" : "comment";
                  const id = (r.proposal_id ?? r.comment_id)!;
                  return (
                    <li key={r.id} className="stack-sm">
                      <span className="row"><Tag tone="warning">{REASON[r.reason]}</Tag><span className="text-xs muted">{formatDateTime(r.created_at)}</span></span>
                      <p className="text-sm">{type === "proposal" ? `Proposta: ${r.proposals?.title}` : `Comentário: “${r.proposal_comments?.body}”`}</p>
                      {r.details && <p className="text-xs muted">{r.details}</p>}
                      <ActionForm action={moderateAction} className="row">
                        <input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
                        <SelectField id={`a-${r.id}`} name="action" label="Ação" options={[{ value: "hide", label: "Ocultar conteúdo" }, { value: "dismiss_report", label: "Manter (descartar denúncia)" }]} />
                        <TextField id={`j-${r.id}`} name="reason" label="Justificativa" maxLength={500} />
                        <div><SubmitButton size="sm">Aplicar</SubmitButton></div>
                      </ActionForm>
                    </li>
                  );
                })}
              </ul>
            )}
          </DataView>
        </Panel>
        <Panel title="Propostas mais apoiadas" description="Registre análise ou resposta oficial quando autorizado.">
          <DataView result={proposals} empty="Nenhuma proposta aberta.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((p) => (
                  <li key={p.id} className="stack-sm">
                    <span className="row-between"><strong className="text-sm">{p.title}</strong><Tag plain>{p.support_count} apoios</Tag></span>
                    <details><summary className="btn btn-outline btn-sm">Responder ou arquivar</summary>
                      <ActionForm action={moderateAction}>
                        <input type="hidden" name="type" value="proposal" /><input type="hidden" name="id" value={p.id} />
                        <SelectField id={`pa-${p.id}`} name="action" label="Ação" options={[{ value: "answer", label: "Publicar resposta oficial" }, { value: "archive", label: "Arquivar" }]} />
                        <TextArea id={`pr-${p.id}`} name="response" label="Resposta pública" optional rows={3} maxLength={4000} />
                        <TextField id={`pj-${p.id}`} name="reason" label="Justificativa interna" maxLength={500} />
                        <div><SubmitButton size="sm">Registrar</SubmitButton></div>
                      </ActionForm>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </DataView>
        </Panel>
      </div>
    </>
  );
}
