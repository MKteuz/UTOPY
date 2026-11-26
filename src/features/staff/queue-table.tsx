import Link from "next/link";
import { DataTable, Pagination } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Tag } from "@/components/ui/tag";
import { REQUEST_KIND_LABEL, REQUEST_STATUS_LABEL, REQUEST_STATUSES } from "@/domain/requests";
import { formatDateTime } from "@/lib/formatting";
import { REQUEST_STATUS_TONE } from "@/features/citizen/status";
import { listDepartments, listQueue, type QueueFilters } from "@/server/repositories/staff";

export const PRIORITY_LABEL: Record<string, string> = { unset: "Não definida", low: "Baixa", normal: "Normal", high: "Alta", urgent: "Urgente" };

const sel = { flex: "0 1 180px", minHeight: 40 } as const;

export async function QueueTable({ basePath, filters, me }: { basePath: string; filters: QueueFilters; me: string }) {
  const [{ rows, total, pageSize }, departments] = await Promise.all([listQueue(filters, me), listDepartments()]);
  const qs = (patch: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const base: Record<string, string | undefined> = { situacao: filters.status, tipo: filters.kind, departamento: filters.department, prioridade: filters.priority, responsavel: filters.assigned, q: filters.q, ordem: filters.sort, dir: filters.dir, pagina: undefined, ...patch };
    Object.entries(base).forEach(([k, v]) => v && sp.set(k, v));
    return `${basePath}?${sp.toString()}`;
  };
  return (
    <div className="stack">
      <form className="panel panel-tight row" role="search" action={basePath}>
        <label className="sr-only" htmlFor="q">Buscar</label>
        <input id="q" name="q" className="input" placeholder="Protocolo ou assunto" defaultValue={filters.q} style={{ flex: "1 1 220px", minHeight: 40 }} />
        <label className="sr-only" htmlFor="situacao">Situação</label>
        <select id="situacao" name="situacao" className="select" defaultValue={filters.status ?? ""} style={sel}>
          <option value="">Todas as situações</option><option value="abertas">Em aberto</option>
          {REQUEST_STATUSES.filter((s) => s !== "draft").map((s) => <option key={s} value={s}>{REQUEST_STATUS_LABEL[s]}</option>)}
        </select>
        <label className="sr-only" htmlFor="tipo">Tipo</label>
        <select id="tipo" name="tipo" className="select" defaultValue={filters.kind ?? ""} style={sel}>
          <option value="">Todos os tipos</option>
          {Object.entries(REQUEST_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {departments.state === "ok" && (
          <>
            <label className="sr-only" htmlFor="departamento">Departamento</label>
            <select id="departamento" name="departamento" className="select" defaultValue={filters.department ?? ""} style={sel}>
              <option value="">Todos os departamentos</option>
              {departments.data.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </>
        )}
        <label className="sr-only" htmlFor="prioridade">Prioridade</label>
        <select id="prioridade" name="prioridade" className="select" defaultValue={filters.priority ?? ""} style={sel}>
          <option value="">Toda prioridade</option>
          {Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="sr-only" htmlFor="responsavel">Responsável</label>
        <select id="responsavel" name="responsavel" className="select" defaultValue={filters.assigned ?? ""} style={sel}>
          <option value="">Qualquer responsável</option><option value="eu">Atribuídas a mim</option><option value="ninguem">Sem responsável</option>
        </select>
        <button className="btn btn-secondary" type="submit">Filtrar</button>
        <Link className="btn btn-quiet" href={basePath}>Limpar</Link>
      </form>
      <section className="panel" aria-label="Resultados">
        <DataView result={rows} empty="Nenhuma solicitação encontrada com esses filtros no seu escopo.">
          {(list) => (
            <>
              <DataTable caption="Fila de solicitações" rowKey={(r) => r.id} rows={list}
                sort={{ key: filters.sort ?? "submitted_at", dir: filters.dir ?? "desc" }}
                buildSortHref={(key, dir) => qs({ ordem: key, dir })}
                columns={[
                  { key: "protocol_number", header: "Protocolo", sortable: true, cell: (r) => <Link className="row-link" href={`/gestao/protocolos/${r.id}`}>{r.protocol_number}</Link> },
                  { key: "title", header: "Assunto", cell: (r) => <span>{r.title}<span className="text-xs muted" style={{ display: "block" }}>{REQUEST_KIND_LABEL[r.kind]} · {r.service_categories?.name}</span></span> },
                  { key: "dep", header: "Departamento", cell: (r) => r.departments?.name ?? "—" },
                  { key: "priority", header: "Prioridade", sortable: true, cell: (r) => <Tag tone={r.priority === "urgent" ? "danger" : r.priority === "high" ? "warning" : "neutral"} plain>{PRIORITY_LABEL[r.priority]}</Tag> },
                  { key: "status", header: "Situação", sortable: true, cell: (r) => <Tag tone={REQUEST_STATUS_TONE[r.status]}>{REQUEST_STATUS_LABEL[r.status]}</Tag> },
                  { key: "submitted_at", header: "Enviada", sortable: true, cell: (r) => (r.submitted_at ? formatDateTime(r.submitted_at) : "—") },
                ]} />
              <Pagination page={filters.page ?? 1} pageSize={pageSize} total={total} hrefFor={(p) => qs({ pagina: String(p) })} />
            </>
          )}
        </DataView>
      </section>
    </div>
  );
}

export function parseQueueFilters(sp: Record<string, string | undefined>): QueueFilters {
  return {
    status: sp.situacao, kind: sp.tipo, department: sp.departamento, priority: sp.prioridade, assigned: sp.responsavel, q: sp.q,
    sort: sp.ordem, dir: sp.dir === "asc" ? "asc" : "desc", page: Math.max(1, Number(sp.pagina) || 1),
  };
}
