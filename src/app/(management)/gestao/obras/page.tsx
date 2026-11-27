import Link from "next/link";
import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { PUBLICATION_STATUS_LABEL, type PublicationStatus } from "@/domain/status";
import { formatDate } from "@/lib/formatting";
import { WORK_STATUS_LABEL } from "@/features/works";
import { addWorkUpdateAction, createWorkAction, setWorkPublicationAction } from "@/server/actions/staff";
import { addWorkLinkAction, updateWorkDetailsAction } from "@/server/actions/engagement";
import { THEMES, THEME_LABEL } from "@/domain/themes";
import { can, requireStaff } from "@/server/auth/guards";
import { runList } from "@/server/repositories/query";
import { listDepartments } from "@/server/repositories/staff";

export default async function WorksAdmin() {
  const guard = await requireStaff("/gestao/obras", "works.manage");
  if (!guard.ok) return null;
  const publish = can(guard.viewer, "works.publish");
  const [works, departments] = await Promise.all([
    runList<{
      id: string; title: string; status: string; publication_status: PublicationStatus; progress_percent: number | null; updated_at: string; source_reference: string;
      category: string; reference_value: number | null; contracted_value: number | null; value_source: string | null; process_reference: string | null; info_date: string | null; status_note: string | null;
    }>((db) =>
      db.from("works").select("id, title, status, publication_status, progress_percent, updated_at, source_reference, category, reference_value, contracted_value, value_source, process_reference, info_date, status_note").order("updated_at", { ascending: false })),
    listDepartments(),
  ]);
  return (
    <>
      <PageIntro title="Obras" description="Cadastro com fonte obrigatória. Percentual de andamento só com critério e origem. Publicação exige permissão específica." />
      <div className="grid-2">
        <Panel title="Obras cadastradas">
          <DataView result={works} empty="Nenhuma obra cadastrada.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((w) => (
                  <li key={w.id} className="stack-sm">
                    <span className="row-between"><strong>{w.title}</strong><span className="row"><Tag plain>{WORK_STATUS_LABEL[w.status]}</Tag><Tag tone={w.publication_status === "published" ? "success" : "neutral"}>{PUBLICATION_STATUS_LABEL[w.publication_status]}</Tag></span></span>
                    <span className="text-xs muted">Fonte: {w.source_reference} · atualizada em {formatDate(w.updated_at)}{w.progress_percent != null ? ` · ${w.progress_percent}%` : ""}</span>
                    <span className="row">
                      {w.publication_status === "published" && <Link className="btn btn-quiet btn-sm" href={`/obras/${w.id}`}>Ver no portal</Link>}
                      {(["draft", "in_review", ...(publish ? ["published"] : []), "archived"] as PublicationStatus[]).filter((s) => s !== w.publication_status).map((s) => (
                        <form key={s} action={setWorkPublicationAction}><input type="hidden" name="id" value={w.id} /><input type="hidden" name="publication" value={s} /><SubmitButton variant="quiet" size="sm">{s === "published" ? "Publicar" : s === "archived" ? "Arquivar" : s === "in_review" ? "Enviar à revisão" : "Voltar a rascunho"}</SubmitButton></form>
                      ))}
                    </span>
                    <details><summary className="btn btn-outline btn-sm">Situação, valores e documentos</summary>
                      <ActionForm action={updateWorkDetailsAction}>
                        <input type="hidden" name="workId" value={w.id} />
                        <div className="grid-2-even">
                          <SelectField id={`st-${w.id}`} name="status" label="Situação administrativa" defaultValue={w.status} options={Object.entries(WORK_STATUS_LABEL).map(([value, label]) => ({ value, label }))} />
                          <SelectField id={`ca-${w.id}`} name="category" label="Categoria" defaultValue={w.category} options={THEMES.map((t) => ({ value: t, label: THEME_LABEL[t] }))} />
                          <TextField id={`rv-${w.id}`} name="referenceValue" label="Valor de referência (R$)" optional defaultValue={w.reference_value?.toFixed(2) ?? ""} hint="Estimativa do edital." />
                          <TextField id={`cv-${w.id}`} name="contractedValue" label="Valor contratado (R$)" optional defaultValue={w.contracted_value?.toFixed(2) ?? ""} hint="Só com contrato confirmado." />
                        </div>
                        <TextField id={`vs-${w.id}`} name="valueSource" label="Origem dos valores" optional maxLength={400} defaultValue={w.value_source ?? ""} />
                        <div className="grid-2-even">
                          <TextField id={`pr-${w.id}`} name="processReference" label="Processo / licitação" optional maxLength={200} defaultValue={w.process_reference ?? ""} />
                          <TextField id={`id-${w.id}`} name="infoDate" type="date" label="Data da informação" optional defaultValue={w.info_date ?? ""} />
                        </div>
                        <TextArea id={`sn-${w.id}`} name="statusNote" label="Observação sobre a situação" optional rows={2} maxLength={400} defaultValue={w.status_note ?? ""} />
                        <div><SubmitButton size="sm">Salvar dados</SubmitButton></div>
                      </ActionForm>
                      <ActionForm action={addWorkLinkAction} resetOnSuccess>
                        <input type="hidden" name="workId" value={w.id} />
                        <TextField id={`lt-${w.id}`} name="title" label="Título do documento ou foto" maxLength={200} />
                        <TextField id={`lu-${w.id}`} name="url" type="url" label="Link (https)" />
                        <SelectField id={`lk-${w.id}`} name="kind" label="Tipo" options={[{ value: "official_source", label: "Fonte oficial" }, { value: "document", label: "Documento" }, { value: "photo", label: "Foto" }]} />
                        <Checkbox name="photoAuthorized">Tenho autorização para publicar esta foto</Checkbox>
                        <div><SubmitButton size="sm" variant="outline">Adicionar link</SubmitButton></div>
                      </ActionForm>
                    </details>
                    <details><summary className="btn btn-outline btn-sm">Registrar atualização</summary>
                      <ActionForm action={addWorkUpdateAction} resetOnSuccess>
                        <input type="hidden" name="workId" value={w.id} />
                        <TextField id={`t-${w.id}`} name="title" label="Título" maxLength={160} />
                        <TextArea id={`b-${w.id}`} name="body" label="Descrição" rows={3} maxLength={4000} />
                        <TextField id={`d-${w.id}`} name="occurredOn" label="Data do fato" type="date" />
                        <TextField id={`s-${w.id}`} name="sourceReference" label="Fonte" maxLength={300} />
                        {publish && <Checkbox name="publish">Publicar imediatamente</Checkbox>}
                        <div><SubmitButton size="sm">Salvar atualização</SubmitButton></div>
                      </ActionForm>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </DataView>
        </Panel>
        <Panel title="Nova obra">
          <ActionForm action={createWorkAction} resetOnSuccess>
            <TextField id="title" name="title" label="Título" maxLength={160} />
            <TextArea id="description" name="description" label="Descrição" rows={4} maxLength={4000} />
            <SelectField id="departmentId" name="departmentId" label="Departamento responsável" placeholder="Selecione" options={departments.state === "ok" ? departments.data.map((d) => ({ value: d.id, label: d.name })) : []} />
            <SelectField id="status" name="status" label="Situação" options={Object.entries(WORK_STATUS_LABEL).map(([value, label]) => ({ value, label }))} />
            <TextField id="locationText" name="locationText" label="Local" optional maxLength={200} />
            <TextField id="sourceReference" name="sourceReference" label="Fonte" maxLength={300} hint="Contrato, processo, ordem de serviço ou documento oficial." />
            <TextField id="budgetReference" name="budgetReference" label="Referência orçamentária" optional maxLength={300} />
            <TextField id="progressPercent" name="progressPercent" label="Andamento (%)" optional type="number" min={0} max={100} />
            <TextField id="progressCriteria" name="progressCriteria" label="Critério do percentual" optional maxLength={300} />
            <TextField id="progressSource" name="progressSource" label="Fonte do percentual" optional maxLength={300} />
            <SelectField id="publication" name="publication" label="Publicação" options={[{ value: "draft", label: "Rascunho" }, { value: "in_review", label: "Enviar à revisão" }, ...(publish ? [{ value: "published", label: "Publicar" }] : [])]} />
            <div><SubmitButton>Cadastrar obra</SubmitButton></div>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
