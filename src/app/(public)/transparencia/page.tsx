import type { Metadata } from "next";
import { PublicPage } from "@/components/layouts/public-page";
import { DataView } from "@/components/feedback/data-state";
import { DataTable } from "@/components/data-display";
import { Tag } from "@/components/ui/tag";
import { Icon } from "@/components/ui/icon";
import { formatDate, formatDateTime } from "@/lib/formatting";
import { getSupabasePublicConfig } from "@/lib/env/public";
import { listDataSources, listPublicDocuments, type DocumentRow } from "@/server/repositories/public-content";

export const metadata: Metadata = { title: "Transparência" };

const DOC_TYPE: Record<string, string> = { report: "Relatório", budget: "Orçamento", contract: "Contrato", law: "Legislação", minutes: "Ata", notice: "Edital", other: "Outro" };
const METHOD: Record<string, string> = { manual: "Atualização manual", api: "API", file_import: "Importação de arquivo" };
const SOURCE_STATUS: Record<string, { label: string; tone: "success" | "warning" | "neutral" | "danger" }> = {
  active: { label: "Ativa", tone: "success" }, not_integrated: { label: "Não integrada", tone: "warning" }, paused: { label: "Pausada", tone: "neutral" }, failing: { label: "Com falha", tone: "danger" },
};

function docHref(d: DocumentRow) {
  if (d.external_url) return d.external_url;
  const base = getSupabasePublicConfig()?.url;
  if (base && d.storage_bucket === "public-documents" && d.storage_path) return `${base}/storage/v1/object/public/public-documents/${d.storage_path}`;
  return null;
}

export default async function TransparencyPage() {
  const [docs, sources] = await Promise.all([listPublicDocuments(), listDataSources()]);
  return (
    <PublicPage title="Transparência" crumbs={[{ href: "/transparencia", label: "Transparência" }]}
      lead="Documentos públicos aprovados e a origem dos dados de cada módulo. Indicadores financeiros só serão exibidos quando houver fonte oficial integrada.">
      <section className="panel" aria-labelledby="docs">
        <div className="panel-head"><div><h2 id="docs">Documentos públicos</h2><p>Somente arquivos existentes e aprovados. Nenhum botão leva a arquivo inexistente.</p></div></div>
        <DataView result={docs} empty="Nenhum documento público foi publicado até agora.">
          {(rows) => (
            <DataTable caption="Documentos públicos" rowKey={(d) => d.id} rows={rows} columns={[
              { key: "t", header: "Documento", cell: (d) => <strong>{d.title}</strong> },
              { key: "k", header: "Tipo", cell: (d) => <Tag plain>{DOC_TYPE[d.doc_type] ?? d.doc_type}</Tag> },
              { key: "o", header: "Origem", cell: (d) => d.origin },
              { key: "d", header: "Data de referência", cell: (d) => (d.reference_date ? formatDate(d.reference_date) : "—") },
              { key: "a", header: "Arquivo", cell: (d) => { const h = docHref(d); return h ? <a className="btn btn-outline btn-sm" href={h} target="_blank" rel="noopener noreferrer"><Icon name="download" size="sm" />Abrir</a> : <span className="text-xs muted">Indisponível</span>; } },
            ]} />
          )}
        </DataView>
      </section>
      <section className="panel" aria-labelledby="fontes">
        <div className="panel-head"><div><h2 id="fontes">Fontes de dados</h2><p>De onde vem cada informação e quando foi atualizada pela última vez.</p></div></div>
        <DataView result={sources} empty="Nenhuma fonte de dados foi registrada. Os módulos permanecem como “não integrados”.">
          {(rows) => (
            <DataTable caption="Fontes de dados" rowKey={(s) => s.id} rows={rows} columns={[
              { key: "n", header: "Fonte", cell: (s) => <strong>{s.name}</strong> },
              { key: "i", header: "Instituição", cell: (s) => s.institution },
              { key: "m", header: "Método", cell: (s) => METHOD[s.method] ?? s.method },
              { key: "s", header: "Situação", cell: (s) => { const st = SOURCE_STATUS[s.status] ?? { label: s.status, tone: "neutral" as const }; return <Tag tone={st.tone}>{st.label}</Tag>; } },
              { key: "u", header: "Última atualização", cell: (s) => (s.last_success_at ? formatDateTime(s.last_success_at) : "Nunca") },
            ]} />
          )}
        </DataView>
      </section>
    </PublicPage>
  );
}
