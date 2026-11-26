import { DataTable, PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, FieldShell, SelectField, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { PUBLICATION_STATUS_LABEL, type PublicationStatus } from "@/domain/status";
import { formatDate } from "@/lib/formatting";
import { createDocumentAction } from "@/server/actions/staff";
import { can, requireStaff } from "@/server/auth/guards";
import { runList } from "@/server/repositories/query";
import { listDepartments } from "@/server/repositories/staff";

const TYPES = { report: "Relatório", budget: "Orçamento", contract: "Contrato", law: "Legislação", minutes: "Ata", notice: "Edital", other: "Outro" };
const VIS = { public: "Público", internal: "Interno", restricted: "Restrito" };

export default async function DocumentsAdmin() {
  const guard = await requireStaff("/gestao/documentos", "documents.manage");
  if (!guard.ok) return null;
  const publish = can(guard.viewer, "documents.publish");
  const [docs, departments] = await Promise.all([
    runList<{ id: string; title: string; doc_type: string; origin: string; visibility: string; publication_status: PublicationStatus; reference_date: string | null; storage_path: string | null; external_url: string | null }>((db) =>
      db.from("documents").select("id, title, doc_type, origin, visibility, publication_status, reference_date, storage_path, external_url").order("created_at", { ascending: false }).limit(100)),
    listDepartments(),
  ]);
  return (
    <>
      <PageIntro title="Documentos e fontes" description="Documento público fica em bucket público somente após publicação; internos e restritos ficam em armazenamento privado com URL assinada." />
      <div className="grid-2">
        <Panel title="Documentos registrados">
          <DataView result={docs} empty="Nenhum documento registrado.">
            {(rows) => (
              <DataTable caption="Documentos" rowKey={(d) => d.id} rows={rows} columns={[
                { key: "t", header: "Título", cell: (d) => <strong>{d.title}</strong> },
                { key: "k", header: "Tipo", cell: (d) => TYPES[d.doc_type as keyof typeof TYPES] },
                { key: "o", header: "Origem", cell: (d) => d.origin },
                { key: "v", header: "Visibilidade", cell: (d) => <Tag plain>{VIS[d.visibility as keyof typeof VIS]}</Tag> },
                { key: "s", header: "Publicação", cell: (d) => <Tag tone={d.publication_status === "published" ? "success" : "neutral"}>{PUBLICATION_STATUS_LABEL[d.publication_status]}</Tag> },
                { key: "d", header: "Referência", cell: (d) => (d.reference_date ? formatDate(d.reference_date) : "—") },
              ]} />
            )}
          </DataView>
        </Panel>
        <Panel title="Registrar documento">
          <ActionForm action={createDocumentAction} resetOnSuccess>
            <TextField id="title" name="title" label="Título" maxLength={200} />
            <SelectField id="docType" name="docType" label="Tipo" options={Object.entries(TYPES).map(([value, label]) => ({ value, label }))} />
            <TextField id="origin" name="origin" label="Órgão de origem" maxLength={200} />
            <TextField id="referenceDate" name="referenceDate" label="Data de referência" optional type="date" />
            {departments.state === "ok" && <SelectField id="departmentId" name="departmentId" label="Departamento" optional placeholder="—" options={departments.data.map((d) => ({ value: d.id, label: d.name }))} />}
            <SelectField id="visibility" name="visibility" label="Visibilidade" options={Object.entries(VIS).map(([value, label]) => ({ value, label }))} />
            <FieldShell id="file" label="Arquivo PDF" optional hint="Até 25 MB. O conteúdo é verificado (assinatura de PDF).">
              <input id="file" name="file" type="file" accept="application/pdf" className="input" style={{ paddingTop: 10 }} />
            </FieldShell>
            <TextField id="externalUrl" name="externalUrl" label="Ou endereço oficial (https)" optional type="url" />
            {publish && <Checkbox name="publish">Publicar agora</Checkbox>}
            <div><SubmitButton>Registrar</SubmitButton></div>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
