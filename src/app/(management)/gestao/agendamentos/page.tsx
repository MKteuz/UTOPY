import { DataTable, PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectField, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatDateTime } from "@/lib/formatting";
import { createSchedulableServiceAction, createSlotsAction, createUnitAction, toggleServiceAction } from "@/server/actions/staff";
import { requireStaff } from "@/server/auth/guards";
import { runList } from "@/server/repositories/query";
import { listDepartments } from "@/server/repositories/staff";

export default async function AppointmentsAdmin() {
  const guard = await requireStaff("/gestao/agendamentos", "appointments.manage");
  if (!guard.ok) return null;
  const [departments, services, units, upcoming] = await Promise.all([
    listDepartments(),
    runList<{ id: string; name: string; is_active: boolean; cancellation_min_hours: number | null }>((db) => db.from("schedulable_services").select("id, name, is_active, cancellation_min_hours").order("name")),
    runList<{ id: string; name: string; is_public: boolean }>((db) => db.from("service_units").select("id, name, is_public").order("name")),
    runList<{ id: string; status: string; appointment_slots: { starts_at: string; schedulable_services: { name: string } | null; service_units: { name: string } | null } | null }>((db) =>
      db.from("appointments").select("id, status, appointment_slots(starts_at, schedulable_services(name), service_units(name))").eq("status", "booked").limit(50) as never),
  ]);
  const deptOptions = departments.state === "ok" ? departments.data.map((d) => ({ value: d.id, label: d.name })) : [];
  return (
    <>
      <PageIntro title="Agendamentos" description="Configure serviços, unidades e horários reais. Serviços nascem inativos e só aparecem ao cidadão após ativação." />
      <div className="grid-2-even">
        <Panel title="Serviços agendáveis">
          <DataView result={services} empty="Nenhum serviço cadastrado." compact>
            {(rows) => (
              <ul className="divider-list">
                {rows.map((s) => (
                  <li key={s.id} className="row-between">
                    <span><strong className="text-sm">{s.name}</strong><span className="text-xs muted" style={{ display: "block" }}>{s.cancellation_min_hours != null ? `Cancelamento até ${s.cancellation_min_hours} h antes` : "Regra de cancelamento não definida"}</span></span>
                    <form action={toggleServiceAction} className="row"><input type="hidden" name="id" value={s.id} /><input type="hidden" name="active" value={String(!s.is_active)} />
                      <Tag tone={s.is_active ? "success" : "neutral"}>{s.is_active ? "Ativo" : "Inativo"}</Tag><SubmitButton variant="quiet" size="sm">{s.is_active ? "Desativar" : "Ativar"}</SubmitButton></form>
                  </li>
                ))}
              </ul>
            )}
          </DataView>
          <details style={{ marginTop: 16 }}><summary className="btn btn-outline btn-sm">Novo serviço</summary>
            <ActionForm action={createSchedulableServiceAction} resetOnSuccess className="stack" >
              <SelectField id="svc-dep" name="departmentId" label="Departamento" placeholder="Selecione" options={deptOptions} />
              <TextField id="svc-name" name="name" label="Nome do serviço" maxLength={120} />
              <TextField id="svc-req" name="requirements" label="Requisitos/documentos" optional maxLength={500} />
              <TextField id="svc-cancel" name="cancellationHours" label="Antecedência mínima para cancelar (horas)" optional type="number" min={0} max={720} hint="Deixe vazio até a regra ser aprovada." />
              <TextField id="svc-window" name="windowDays" label="Janela de agendamento (dias)" optional type="number" min={1} max={180} />
              <div><SubmitButton size="sm">Cadastrar serviço</SubmitButton></div>
            </ActionForm>
          </details>
        </Panel>
        <Panel title="Unidades de atendimento">
          <DataView result={units} empty="Nenhuma unidade cadastrada." compact>
            {(rows) => (<ul className="divider-list">{rows.map((u) => (<li key={u.id} className="row-between"><strong className="text-sm">{u.name}</strong><Tag tone={u.is_public ? "success" : "neutral"}>{u.is_public ? "Pública" : "Interna"}</Tag></li>))}</ul>)}
          </DataView>
          <details style={{ marginTop: 16 }}><summary className="btn btn-outline btn-sm">Nova unidade</summary>
            <ActionForm action={createUnitAction} resetOnSuccess>
              <SelectField id="u-dep" name="departmentId" label="Departamento" placeholder="Selecione" options={deptOptions} />
              <TextField id="u-name" name="name" label="Nome" maxLength={160} />
              <TextField id="u-addr" name="address" label="Endereço" optional maxLength={200} />
              <TextField id="u-src" name="sourceReference" label="Fonte do cadastro" maxLength={300} hint="Ex.: ato, cadastro oficial ou responsável que confirmou." />
              <Checkbox name="isPublic">Exibir no portal público</Checkbox>
              <div><SubmitButton size="sm">Cadastrar unidade</SubmitButton></div>
            </ActionForm>
          </details>
        </Panel>
      </div>
      {services.state === "ok" && units.state === "ok" && (
        <Panel title="Abrir horários" description="Gera horários consecutivos no intervalo. A reserva é protegida contra dupla marcação no banco.">
          <ActionForm action={createSlotsAction} className="stack">
            <div className="grid-2-even">
              <SelectField id="sl-svc" name="serviceId" label="Serviço" options={services.data.map((s) => ({ value: s.id, label: s.name }))} />
              <SelectField id="sl-unit" name="unitId" label="Unidade" options={units.data.map((u) => ({ value: u.id, label: u.name }))} />
              <TextField id="sl-date" name="date" label="Data" type="date" />
              <TextField id="sl-min" name="minutes" label="Duração (min)" type="number" defaultValue={30} min={5} max={240} />
              <TextField id="sl-start" name="start" label="Início" type="time" defaultValue="08:00" />
              <TextField id="sl-end" name="end" label="Fim" type="time" defaultValue="12:00" />
              <TextField id="sl-cap" name="capacity" label="Vagas por horário" type="number" defaultValue={1} min={1} max={50} />
            </div>
            <div><SubmitButton>Abrir horários</SubmitButton></div>
          </ActionForm>
        </Panel>
      )}
      <Panel title="Próximas reservas">
        <DataView result={upcoming} empty="Nenhuma reserva ativa.">
          {(rows) => (
            <DataTable caption="Reservas" rowKey={(a) => a.id} rows={rows} columns={[
              { key: "s", header: "Serviço", cell: (a) => a.appointment_slots?.schedulable_services?.name },
              { key: "u", header: "Unidade", cell: (a) => a.appointment_slots?.service_units?.name },
              { key: "d", header: "Horário", cell: (a) => (a.appointment_slots ? formatDateTime(a.appointment_slots.starts_at) : "—") },
            ]} />
          )}
        </DataView>
      </Panel>
    </>
  );
}
