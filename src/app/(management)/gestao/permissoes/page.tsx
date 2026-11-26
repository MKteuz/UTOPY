import { DataTable, PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { PERMISSIONS, ROLE_DEFINITIONS, ROLES } from "@/domain/permissions";
import { formatDate } from "@/lib/formatting";
import { grantRoleAction, revokeRoleAction } from "@/server/actions/staff";
import { requireStaff } from "@/server/auth/guards";
import { authorNames } from "@/server/repositories/participation";
import { listAllSchools, listAssignments, listDepartments, listStaffMembers } from "@/server/repositories/staff";

export default async function PermissionsPage() {
  const guard = await requireStaff("/gestao/permissoes", "permissions.manage");
  if (!guard.ok) return null;
  const [assignments, members, departments, schools] = await Promise.all([listAssignments(), listStaffMembers(), listDepartments(), listAllSchools()]);
  const names = members.state === "ok" ? await authorNames(members.data.map((m) => m.user_id)) : new Map<string, string>();
  const deptName = new Map(departments.state === "ok" ? departments.data.map((d) => [d.id, d.name]) : []);
  const schoolName = new Map(schools.state === "ok" ? schools.data.map((s) => [s.id, s.name]) : []);
  return (
    <>
      <PageIntro title="Permissões" description="Menor privilégio por padrão. Papéis de secretaria e escola exigem escopo. Ninguém altera os próprios papéis — regra do banco." />
      <div className="grid-2">
        <Panel title="Atribuições ativas">
          <DataView result={assignments} empty="Nenhum papel atribuído.">
            {(rows) => (
              <DataTable caption="Atribuições" rowKey={(a) => a.id} rows={rows} columns={[
                { key: "u", header: "Servidor", cell: (a) => names.get(a.user_id) ?? "—" },
                { key: "r", header: "Papel", cell: (a) => ROLE_DEFINITIONS[a.role_key as keyof typeof ROLE_DEFINITIONS]?.label ?? a.role_key },
                { key: "e", header: "Escopo", cell: (a) => <Tag plain>{a.department_id ? deptName.get(a.department_id) : a.school_id ? schoolName.get(a.school_id) : "Global"}</Tag> },
                { key: "d", header: "Desde", cell: (a) => formatDate(a.granted_at) },
                { key: "x", header: "Ação", cell: (a) => a.user_id === guard.viewer.userId ? <span className="text-xs muted">Seu papel</span> : <form action={revokeRoleAction}><input type="hidden" name="assignmentId" value={a.id} /><SubmitButton size="sm" variant="quiet">Revogar</SubmitButton></form> },
              ]} />
            )}
          </DataView>
        </Panel>
        <Panel title="Atribuir papel">
          {members.state === "ok" ? (
            <ActionForm action={grantRoleAction}>
              <SelectField id="userId" name="userId" label="Servidor" options={members.data.filter((m) => m.user_id !== guard.viewer.userId && (m.status === "active" || m.status === "invited")).map((m) => ({ value: m.user_id, label: names.get(m.user_id) ?? m.user_id }))} />
              <SelectField id="role" name="role" label="Papel" options={ROLES.map((r) => ({ value: r, label: `${ROLE_DEFINITIONS[r].label} (${ROLE_DEFINITIONS[r].scope === "global" ? "global" : ROLE_DEFINITIONS[r].scope === "school" ? "por escola" : "por secretaria"})` }))} />
              <SelectField id="departmentId" name="departmentId" label="Secretaria/departamento" optional placeholder="—" options={departments.state === "ok" ? departments.data.map((d) => ({ value: d.id, label: d.name })) : []} />
              <SelectField id="schoolId" name="schoolId" label="Escola" optional placeholder="—" options={schools.state === "ok" ? schools.data.map((s) => ({ value: s.id, label: s.name })) : []} />
              <div><SubmitButton>Atribuir</SubmitButton></div>
            </ActionForm>
          ) : <p className="text-sm muted">Convide servidores em Equipes antes de atribuir papéis.</p>}
        </Panel>
      </div>
      <Panel title="Matriz de papéis" description="Fonte: catálogo do banco (migration 0007), espelhado em docs/permissions-matrix.md.">
        <div style={{ overflowX: "auto" }}>
          <table className="data-table" style={{ minWidth: 900 }}>
            <caption className="sr-only">Permissões por papel</caption>
            <thead><tr><th scope="col">Permissão</th>{ROLES.map((r) => <th key={r} scope="col" style={{ whiteSpace: "normal", fontSize: 11 }}>{ROLE_DEFINITIONS[r].label}</th>)}</tr></thead>
            <tbody>{PERMISSIONS.map((p) => (<tr key={p}><th scope="row" style={{ fontFamily: "monospace", fontSize: 12 }}>{p}</th>{ROLES.map((r) => <td key={r} style={{ textAlign: "center" }}>{ROLE_DEFINITIONS[r].permissions.includes(p) ? <span aria-label="sim">●</span> : <span aria-label="não" className="muted">·</span>}</td>)}</tr>))}</tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
