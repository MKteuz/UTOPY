import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatDate } from "@/lib/formatting";
import { createOmbudsmanAction } from "@/server/actions/citizen";
import { requireCitizen } from "@/server/auth/guards";
import { listMyOmbudsmanReports } from "@/server/repositories/citizen";

const KIND: Record<string, string> = { complaint: "Reclamação", report: "Denúncia", suggestion: "Sugestão", praise: "Elogio", request: "Solicitação" };
const STATUS: Record<string, string> = { submitted: "Registrada", in_analysis: "Em análise", forwarded: "Encaminhada", answered: "Respondida", closed: "Encerrada" };

export default async function OmbudsmanPage() {
  const guard = await requireCitizen("/cidadao/ouvidoria");
  if (!guard.ok) return null;
  const mine = await listMyOmbudsmanReports(guard.viewer.userId);
  return (
    <>
      <PageIntro eyebrow="Ouvidoria" title="Manifestação à ouvidoria" description="Reclamações, denúncias, sugestões e elogios sobre serviços públicos. Acesso restrito à equipe de ouvidoria." />
      <Alert tone="info">Sua identidade fica visível somente para a ouvidoria. Procedimentos oficiais e prazos serão publicados após definição do município.</Alert>
      <div className="grid-2">
        <Panel title="Nova manifestação">
          <ActionForm action={createOmbudsmanAction} resetOnSuccess>
            <SelectField id="kind" name="kind" label="Tipo" options={Object.entries(KIND).map(([value, label]) => ({ value, label }))} />
            <TextField id="subject" name="subject" label="Assunto" maxLength={160} />
            <TextArea id="description" name="description" label="Descrição" rows={6} maxLength={6000} />
            <div><SubmitButton pendingLabel="Registrando…">Registrar manifestação</SubmitButton></div>
          </ActionForm>
        </Panel>
        <Panel title="Minhas manifestações">
          <DataView result={mine} empty="Nenhuma manifestação registrada.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((r) => (
                  <li key={r.id} className="stack-sm">
                    <span className="row-between"><strong className="text-sm">{r.protocol_number}</strong><Tag tone="info">{STATUS[r.status] ?? r.status}</Tag></span>
                    <span>{r.subject}</span>
                    <span className="text-xs muted">{KIND[r.kind]} · {formatDate(r.created_at)}</span>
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
