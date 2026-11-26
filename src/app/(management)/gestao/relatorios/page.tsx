import { DataTable, PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { REQUEST_KIND_LABEL, REQUEST_STATUS_LABEL, type RequestKind, type RequestStatus } from "@/domain/requests";
import { formatInteger } from "@/lib/formatting";
import { can, requireStaff } from "@/server/auth/guards";
import { aggregate, loadRequestReport } from "@/server/repositories/reports";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function Bars({ data, label }: { data: [string, number][]; label: string }) {
  const max = Math.max(1, ...data.map(([, n]) => n));
  return (
    <figure className="stack-sm" style={{ margin: 0 }}>
      <figcaption className="sr-only">{label}</figcaption>
      {data.map(([k, n]) => (
        <div key={k} style={{ display: "grid", gridTemplateColumns: "minmax(120px, 1fr) 2fr auto", gap: 12, alignItems: "center" }} className="text-sm">
          <span>{k}</span>
          <span className="progress" aria-hidden="true" style={{ height: 10 }}><span style={{ width: `${(n / max) * 100}%`, background: "var(--chart-1)" }} /></span>
          <strong style={{ fontVariantNumeric: "tabular-nums" }}>{formatInteger(n)}</strong>
        </div>
      ))}
    </figure>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string }> }) {
  const guard = await requireStaff("/gestao/relatorios", "reports.read");
  if (!guard.ok) return null;
  const sp = await searchParams;
  const from = sp.de && DATE.test(sp.de) ? sp.de : undefined;
  const to = sp.ate && DATE.test(sp.ate) ? sp.ate : undefined;
  const report = await loadRequestReport(from, to);
  const exportable = can(guard.viewer, "reports.export");
  const qs = new URLSearchParams({ ...(from ? { de: from } : {}), ...(to ? { ate: to } : {}) }).toString();
  return (
    <>
      <PageIntro title="Relatórios" description="Gerados a partir dos registros reais do seu escopo, com período informado. Sem dados pessoais."
        actions={exportable && report.state === "ok" ? <a className="btn btn-secondary" href={`/api/relatorios${qs ? `?${qs}` : ""}`}>Exportar CSV</a> : undefined} />
      <form className="panel panel-tight row" action="/gestao/relatorios">
        <label className="text-sm" htmlFor="de">De</label><input id="de" name="de" type="date" className="input" defaultValue={from} style={{ maxWidth: 200, minHeight: 40 }} />
        <label className="text-sm" htmlFor="ate">Até</label><input id="ate" name="ate" type="date" className="input" defaultValue={to} style={{ maxWidth: 200, minHeight: 40 }} />
        <button className="btn btn-secondary" type="submit">Aplicar período</button>
        <span className="text-xs muted">Período: {from ?? "início"} a {to ?? "hoje"} · Origem: solicitações registradas no Utopy</span>
      </form>
      <DataView result={report} empty="Sem solicitações no período e no seu escopo. Relatórios não são gerados com dados de exemplo.">
        {(rows) => {
          const byStatus = aggregate(rows, (r) => REQUEST_STATUS_LABEL[r.status as RequestStatus]);
          const byKind = aggregate(rows, (r) => REQUEST_KIND_LABEL[r.kind as RequestKind]);
          const byDept = aggregate(rows, (r) => r.departments?.name ?? "Sem departamento");
          return (
            <>
              <div className="grid-2-even">
                <Panel title="Por situação" description={`${formatInteger(rows.length)} solicitações`}><Bars data={byStatus} label="Solicitações por situação" /></Panel>
                <Panel title="Por tipo"><Bars data={byKind} label="Solicitações por tipo" /></Panel>
              </div>
              <Panel title="Por departamento" description="Mesmos dados em tabela.">
                <DataTable caption="Solicitações por departamento" rowKey={(r) => r[0]} rows={byDept} columns={[
                  { key: "d", header: "Departamento", cell: (r) => r[0] },
                  { key: "n", header: "Quantidade", numeric: true, cell: (r) => formatInteger(r[1]) },
                ]} />
              </Panel>
            </>
          );
        }}
      </DataView>
    </>
  );
}
