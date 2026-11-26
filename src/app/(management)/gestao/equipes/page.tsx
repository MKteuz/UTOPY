import { DataTable, PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { STAFF_STATUS_LABEL, type StaffStatus } from "@/domain/status";
import { formatDate } from "@/lib/formatting";
import { inviteStaffAction, setStaffStatusAction } from "@/server/actions/staff";
import { requireStaff } from "@/server/auth/guards";
import { listStaffMembers } from "@/server/repositories/staff";
import { authorNames } from "@/server/repositories/participation";

export default async function TeamsPage() {
  const guard = await requireStaff("/gestao/equipes", "staff.manage");
  if (!guard.ok) return null;
  const members = await listStaffMembers();
  const names = members.state === "ok" ? await authorNames(members.data.map((m) => m.user_id)) : new Map<string, string>();
  return (
    <>
      <PageIntro title="Equipes" description="Contas de servidores existem somente por convite. Bloqueio e revogação encerram o acesso e ficam auditados." />
      <div className="grid-2">
        <Panel title="Servidores">
          <DataView result={members} empty="Nenhum servidor convidado ainda.">
            {(rows) => (
              <DataTable caption="Servidores" rowKey={(m) => m.user_id} rows={rows} columns={[
                { key: "n", header: "Servidor", cell: (m) => <span><strong>{names.get(m.user_id)}</strong><span className="text-xs muted" style={{ display: "block" }}>{m.job_title ?? "Cargo não informado"}</span></span> },
                { key: "s", header: "Situação", cell: (m) => <Tag tone={m.status === "active" ? "success" : m.status === "invited" ? "info" : "danger"}>{STAFF_STATUS_LABEL[m.status as StaffStatus]}</Tag> },
                { key: "d", header: "Convidado em", cell: (m) => formatDate(m.invited_at) },
                { key: "a", header: "Ação", cell: (m) => m.user_id === guard.viewer.userId ? <span className="text-xs muted">Sua conta</span> : (
                  <details><summary className="btn btn-quiet btn-sm">Alterar acesso</summary>
                    <ActionForm action={setStaffStatusAction}>
                      <input type="hidden" name="userId" value={m.user_id} />
                      <SelectField id={`st-${m.user_id}`} name="status" label="Novo estado" options={[{ value: "blocked", label: "Bloquear" }, { value: "revoked", label: "Revogar (remove papéis)" }, { value: "active", label: "Reativar" }]} />
                      <TextField id={`rs-${m.user_id}`} name="reason" label="Justificativa" maxLength={500} />
                      <div><SubmitButton size="sm" variant="danger">Confirmar</SubmitButton></div>
                    </ActionForm>
                  </details>
                ) },
              ]} />
            )}
          </DataView>
        </Panel>
        <Panel title="Convidar servidor">
          <Alert tone="info">Convites usam a chave secreta do Supabase, disponível apenas no servidor. Depois do aceite, atribua papéis com escopo em Permissões.</Alert>
          <ActionForm action={inviteStaffAction} resetOnSuccess>
            <TextField id="fullName" name="fullName" label="Nome completo" maxLength={120} />
            <TextField id="email" name="email" label="E-mail institucional" type="email" />
            <TextField id="jobTitle" name="jobTitle" label="Cargo" optional maxLength={120} />
            <div><SubmitButton pendingLabel="Enviando…">Enviar convite</SubmitButton></div>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
