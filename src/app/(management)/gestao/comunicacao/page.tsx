import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { PUBLICATION_STATUS_LABEL, type PublicationStatus } from "@/domain/status";
import { formatDateTime } from "@/lib/formatting";
import { createNoticeAction, reviewNoticeAction } from "@/server/actions/staff";
import { can, requireStaff } from "@/server/auth/guards";
import { runList } from "@/server/repositories/query";
import { listDepartments } from "@/server/repositories/staff";

const TOPICS = { general: "Geral", education: "Educação", health: "Saúde", transport: "Transporte", works: "Obras", services: "Serviços" };

export default async function CommunicationAdmin() {
  const guard = await requireStaff("/gestao/comunicacao", "notices.draft");
  if (!guard.ok) return null;
  const me = guard.viewer.userId;
  const approver = can(guard.viewer, "notices.approve");
  const [notices, departments] = await Promise.all([
    runList<{ id: string; title: string; status: PublicationStatus; topic: string; author_id: string; created_at: string; published_at: string | null; summary: string | null }>((db) =>
      db.from("notices").select("id, title, status, topic, author_id, created_at, published_at, summary").order("created_at", { ascending: false }).limit(60)),
    listDepartments(),
  ]);
  const decisions = (n: { status: PublicationStatus; author_id: string }) => {
    const out: [string, string][] = [];
    if (n.status === "draft" && n.author_id === me) out.push(["submit", "Enviar para revisão"]);
    if (approver && n.author_id !== me && n.status === "in_review") out.push(["approve", "Aprovar"], ["publish", "Aprovar e publicar"], ["return", "Devolver"]);
    if (approver && n.author_id !== me && n.status === "approved") out.push(["publish", "Publicar"], ["return", "Devolver"]);
    if (approver && n.status === "published") out.push(["archive", "Arquivar"]);
    return out;
  };
  return (
    <>
      <PageIntro title="Comunicação institucional" description="Rascunho → revisão → aprovação → publicação. Quem escreve não aprova o próprio texto (regra garantida pelo banco)." />
      <div className="grid-2">
        <Panel title="Avisos">
          <DataView result={notices} empty="Nenhum aviso criado.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((n) => (
                  <li key={n.id} className="stack-sm">
                    <span className="row-between"><strong>{n.title}</strong><span className="row"><Tag plain>{TOPICS[n.topic as keyof typeof TOPICS]}</Tag><Tag tone={n.status === "published" ? "success" : n.status === "in_review" ? "warning" : "neutral"}>{PUBLICATION_STATUS_LABEL[n.status]}</Tag></span></span>
                    <span className="text-xs muted">{n.author_id === me ? "Seu texto" : "Outro autor"} · criado em {formatDateTime(n.created_at)}{n.published_at ? ` · publicado em ${formatDateTime(n.published_at)}` : ""}</span>
                    {decisions(n).length > 0 && (
                      <span className="row">
                        {decisions(n).map(([d, label]) => (
                          <ActionForm key={d} action={reviewNoticeAction} className="row"><input type="hidden" name="noticeId" value={n.id} /><input type="hidden" name="decision" value={d} />
                            <SubmitButton size="sm" variant={d === "publish" ? "primary" : "secondary"}>{label}</SubmitButton></ActionForm>
                        ))}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </DataView>
        </Panel>
        <Panel title="Novo aviso">
          <ActionForm action={createNoticeAction} resetOnSuccess>
            <TextField id="title" name="title" label="Título" maxLength={160} />
            <TextField id="summary" name="summary" label="Resumo" optional maxLength={300} />
            <TextArea id="body" name="body" label="Texto" rows={8} maxLength={20000} hint="Parágrafos separados por linha em branco." />
            <SelectField id="topic" name="topic" label="Tema" options={Object.entries(TOPICS).map(([value, label]) => ({ value, label }))} />
            <SelectField id="audience" name="audience" label="Público" options={[{ value: "public", label: "Todos (portal público)" }, { value: "citizens", label: "Somente cidadãos com conta" }, { value: "school_community", label: "Comunidade escolar" }]} />
            {departments.state === "ok" && <SelectField id="departmentId" name="departmentId" label="Secretaria responsável" optional placeholder="Comunicação institucional" options={departments.data.map((d) => ({ value: d.id, label: d.name }))} />}
            <TextField id="sourceReference" name="sourceReference" label="Fonte" optional maxLength={300} />
            <div><SubmitButton>Salvar rascunho</SubmitButton></div>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
