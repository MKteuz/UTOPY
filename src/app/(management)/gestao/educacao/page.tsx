import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { PUBLICATION_STATUS_LABEL, type PublicationStatus } from "@/domain/status";
import { formatDate } from "@/lib/formatting";
import { CALENDAR_KIND, EDU_KIND } from "@/features/education/education-public";
import { createCalendarEventAction, createEducationPostAction, createSchoolAction } from "@/server/actions/staff";
import { can, requireStaff } from "@/server/auth/guards";
import { runList } from "@/server/repositories/query";
import { listAllSchools, listDepartments } from "@/server/repositories/staff";

export default async function EducationAdmin() {
  const guard = await requireStaff("/gestao/educacao", "education.manage");
  if (!guard.ok) return null;
  const v = guard.viewer;
  const publish = can(v, "education.publish");
  const transport = can(v, "school_transport.manage");
  const [departments, schools, calendar, posts] = await Promise.all([
    listDepartments(), listAllSchools(),
    runList<{ id: string; title: string; kind: string; starts_on: string; ends_on: string; publication_status: PublicationStatus }>((db) => db.from("school_calendar_events").select("id, title, kind, starts_on, ends_on, publication_status").order("starts_on", { ascending: false }).limit(40)),
    runList<{ id: string; title: string; kind: string; publication_status: PublicationStatus; updated_at: string }>((db) => db.from("education_posts").select("id, title, kind, publication_status, updated_at").order("updated_at", { ascending: false }).limit(40)),
  ]);
  const deptOptions = departments.state === "ok" ? departments.data.map((d) => ({ value: d.id, label: d.name })) : [];
  const schoolOptions = schools.state === "ok" ? schools.data.map((s) => ({ value: s.id, label: s.name })) : [];
  const kinds = Object.entries(EDU_KIND).filter(([k]) => k !== "school_transport" || transport);
  return (
    <>
      <PageIntro title="Educação" description="Calendário, escolas e comunicados escolares. Acesso por secretaria e escola. Sem dados individuais de estudantes." />
      <Alert tone="info">Fora do escopo inicial: notas, faltas, ocorrências, matrícula online com dados de menores e rotas individuais de transporte.</Alert>
      <div className="grid-2-even">
        <Panel title="Calendário escolar">
          <DataView result={calendar} empty="Nenhuma data registrada." compact>
            {(rows) => (<ul className="divider-list">{rows.map((e) => (<li key={e.id} className="row-between"><span className="text-sm"><strong>{e.title}</strong><span className="muted" style={{ display: "block" }}>{formatDate(e.starts_on)}{e.ends_on !== e.starts_on ? ` a ${formatDate(e.ends_on)}` : ""} · {CALENDAR_KIND[e.kind]}</span></span><Tag tone={e.publication_status === "published" ? "success" : "neutral"}>{PUBLICATION_STATUS_LABEL[e.publication_status]}</Tag></li>))}</ul>)}
          </DataView>
          <details style={{ marginTop: 16 }}><summary className="btn btn-outline btn-sm">Nova data</summary>
            <ActionForm action={createCalendarEventAction} resetOnSuccess>
              <SelectField id="c-dep" name="departmentId" label="Secretaria" placeholder="Selecione" options={deptOptions} />
              <SelectField id="c-sch" name="schoolId" label="Escola" optional placeholder="Toda a rede" options={schoolOptions} />
              <TextField id="c-title" name="title" label="Título" maxLength={160} />
              <SelectField id="c-kind" name="kind" label="Tipo" options={Object.entries(CALENDAR_KIND).map(([value, label]) => ({ value, label }))} />
              <TextField id="c-start" name="startsOn" label="Início" type="date" />
              <TextField id="c-end" name="endsOn" label="Fim" type="date" />
              <TextField id="c-src" name="sourceReference" label="Fonte" maxLength={300} hint="Ex.: resolução ou calendário oficial aprovado." />
              {publish && <Checkbox name="publish">Publicar</Checkbox>}
              <div><SubmitButton size="sm">Salvar data</SubmitButton></div>
            </ActionForm>
          </details>
        </Panel>
        <Panel title="Comunicados e informações">
          <DataView result={posts} empty="Nenhuma publicação." compact>
            {(rows) => (<ul className="divider-list">{rows.map((p) => (<li key={p.id} className="row-between"><span className="text-sm"><strong>{p.title}</strong><span className="muted" style={{ display: "block" }}>{EDU_KIND[p.kind]} · {formatDate(p.updated_at)}</span></span><Tag tone={p.publication_status === "published" ? "success" : "neutral"}>{PUBLICATION_STATUS_LABEL[p.publication_status]}</Tag></li>))}</ul>)}
          </DataView>
          <details style={{ marginTop: 16 }}><summary className="btn btn-outline btn-sm">Nova publicação</summary>
            <ActionForm action={createEducationPostAction} resetOnSuccess>
              <SelectField id="p-dep" name="departmentId" label="Secretaria" placeholder="Selecione" options={deptOptions} />
              <SelectField id="p-sch" name="schoolId" label="Escola" optional placeholder="Toda a rede" options={schoolOptions} />
              <SelectField id="p-kind" name="kind" label="Tipo" options={kinds.map(([value, label]) => ({ value, label }))} />
              <TextField id="p-title" name="title" label="Título" maxLength={160} />
              <TextArea id="p-body" name="body" label="Texto" rows={5} maxLength={8000} hint="Transporte escolar: apenas avisos gerais. Nunca horários ou trajetos individuais de estudantes." />
              <TextField id="p-src" name="sourceReference" label="Fonte" maxLength={300} />
              {publish && <Checkbox name="publish">Publicar</Checkbox>}
              <div><SubmitButton size="sm">Salvar publicação</SubmitButton></div>
            </ActionForm>
          </details>
        </Panel>
      </div>
      {publish && (
        <Panel title="Diretório de escolas" description="Somente informações públicas verificadas.">
          <div className="grid-2-even">
            <DataView result={schools} empty="Nenhuma escola cadastrada." compact>
              {(rows) => (<ul className="divider-list">{rows.map((s) => (<li key={s.id} className="row-between"><span className="text-sm"><strong>{s.name}</strong><span className="muted" style={{ display: "block" }}>{s.inep_code ? `INEP ${s.inep_code} · ` : ""}Fonte: {s.source_reference}</span></span><Tag tone={s.is_public ? "success" : "neutral"}>{s.is_public ? "Pública" : "Interna"}</Tag></li>))}</ul>)}
            </DataView>
            <ActionForm action={createSchoolAction} resetOnSuccess>
              <SelectField id="s-dep" name="departmentId" label="Secretaria" placeholder="Selecione" options={deptOptions} />
              <TextField id="s-name" name="name" label="Nome da escola" maxLength={160} />
              <TextField id="s-inep" name="inepCode" label="Código INEP" optional inputMode="numeric" maxLength={8} />
              <TextField id="s-addr" name="address" label="Endereço" optional maxLength={200} />
              <TextField id="s-phone" name="phone" label="Telefone público" optional maxLength={30} />
              <TextField id="s-mail" name="email" label="E-mail público" optional type="email" />
              <TextField id="s-stages" name="stages" label="Etapas atendidas" optional hint="Separadas por vírgula. Ex.: Educação infantil, Ensino fundamental I" />
              <TextField id="s-src" name="sourceReference" label="Fonte" maxLength={300} />
              <Checkbox name="isPublic">Exibir no portal público</Checkbox>
              <div><SubmitButton size="sm">Cadastrar escola</SubmitButton></div>
            </ActionForm>
          </div>
        </Panel>
      )}
    </>
  );
}
