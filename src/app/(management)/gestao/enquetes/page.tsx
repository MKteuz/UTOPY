import Link from "next/link";
import { PageIntro, Panel, DataTable } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatDate, formatInteger } from "@/lib/formatting";
import { PUBLICATION_STATUS_LABEL, type PublicationStatus } from "@/domain/status";
import { POLL_PHASE_LABEL, THEMES, THEME_LABEL, pollPhase, themeLabel } from "@/domain/themes";
import { createPollAction } from "@/server/actions/engagement";
import { requireStaff } from "@/server/auth/guards";
import { runList } from "@/server/repositories/query";

type Row = { id: string; title: string; category: string; status: string; opens_at: string | null; closes_at: string | null; results_public: boolean; is_featured: boolean };

export default async function ManagePollsPage() {
  const guard = await requireStaff("/gestao/enquetes", "polls.manage");
  if (!guard.ok) return null;
  const [polls, results] = await Promise.all([
    runList<Row>((db) => db.from("polls").select("id, title, category, status, opens_at, closes_at, results_public, is_featured").order("created_at", { ascending: false })),
    runList<{ poll_id: string; votes: number }>((db) => db.rpc("poll_results_overview")),
  ]);
  const totals = new Map<string, number>();
  if (results.state === "ok") for (const r of results.data) totals.set(r.poll_id, (totals.get(r.poll_id) ?? 0) + Number(r.votes));
  return (
    <>
      <PageIntro title="Enquetes" description="Crie, edite e encerre enquetes. Depois do primeiro voto, as alternativas ficam travadas pelo banco de dados para não mudar o sentido dos votos já registrados." />
      <Panel title="Todas as enquetes">
        <DataView result={polls} empty="Nenhuma enquete cadastrada.">
          {(rows) => (
            <DataTable caption="Enquetes" rowKey={(r) => r.id} rows={rows} columns={[
              { key: "t", header: "Pergunta", cell: (r) => <Link className="link" href={`/gestao/enquetes/${r.id}`}>{r.title}</Link> },
              { key: "c", header: "Categoria", cell: (r) => themeLabel(r.category) },
              { key: "s", header: "Publicação", cell: (r) => <Tag tone={r.status === "published" ? "success" : "neutral"}>{PUBLICATION_STATUS_LABEL[r.status as PublicationStatus]}</Tag> },
              { key: "f", header: "Fase", cell: (r) => POLL_PHASE_LABEL[pollPhase(r)] },
              { key: "d", header: "Período", cell: (r) => `${r.opens_at ? formatDate(r.opens_at) : "—"} a ${r.closes_at ? formatDate(r.closes_at) : "—"}` },
              { key: "v", header: "Votos", numeric: true, cell: (r) => formatInteger(totals.get(r.id) ?? 0) },
            ]} />
          )}
        </DataView>
      </Panel>
      <Panel title="Nova enquete" description="Consulta comunitária informal. Evite perguntas que induzam a resposta.">
        <ActionForm action={createPollAction} resetOnSuccess>
          <TextField id="title" name="title" label="Pergunta" maxLength={160} />
          <div className="grid-2-even">
            <TextField id="description" name="description" label="Título curto" optional maxLength={160} hint="Ex.: Enchentes nos Pratas" />
            <SelectField id="category" name="category" label="Categoria" options={THEMES.map((t) => ({ value: t, label: THEME_LABEL[t] }))} />
          </div>
          <TextArea id="context" name="context" label="Contexto e fontes" optional rows={3} maxLength={1500} />
          <div className="grid-2-even">
            <TextField id="opensAt" name="opensAt" type="datetime-local" label="Abertura (horário de Brasília)" />
            <TextField id="closesAt" name="closesAt" type="datetime-local" label="Encerramento (horário de Brasília)" />
          </div>
          <TextArea id="options" name="options" label="Alternativas" rows={5} hint="Uma por linha, de 2 a 10." />
          <Checkbox name="resultsPublic" defaultChecked>Mostrar resultados parciais ao público</Checkbox>
          <Checkbox name="featured">Destacar na página inicial</Checkbox>
          <Checkbox name="publish">Publicar agora (senão fica como rascunho)</Checkbox>
          <div><SubmitButton pendingLabel="Criando…">Criar enquete</SubmitButton></div>
        </ActionForm>
      </Panel>
    </>
  );
}
