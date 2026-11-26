import Link from "next/link";
import { DataTable, PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Tag } from "@/components/ui/tag";
import { formatDateTime } from "@/lib/formatting";
import { requireStaff } from "@/server/auth/guards";
import { listAudit } from "@/server/repositories/staff";

const RESOURCES = ["service_request", "staff_member", "notice", "works", "documents", "profile", "information_request", "institutional_settings"];

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ recurso?: string; pagina?: string }> }) {
  const guard = await requireStaff("/gestao/auditoria", "audit.read");
  if (!guard.ok) return null;
  const sp = await searchParams;
  const resource = RESOURCES.includes(sp.recurso ?? "") ? sp.recurso : undefined;
  const page = Math.max(1, Number(sp.pagina) || 1);
  const rows = await listAudit({ resource, page });
  const hasNext = rows.state === "ok" && rows.data.length > 50;
  return (
    <>
      <PageIntro title="Auditoria" description="Trilha imutável de ações administrativas. Somente leitura — nenhum perfil pode alterar ou apagar registros pela aplicação." />
      <nav className="segmented" aria-label="Filtrar por recurso">
        <Link href="/gestao/auditoria" aria-current={!resource ? "page" : undefined}>Tudo</Link>
        {RESOURCES.map((r) => <Link key={r} href={`/gestao/auditoria?recurso=${r}`} aria-current={resource === r ? "page" : undefined}>{r}</Link>)}
      </nav>
      <Panel>
        <DataView result={rows.state === "ok" ? { state: "ok", data: rows.data.slice(0, 50) } : rows} empty="Nenhum registro de auditoria.">
          {(list) => (
            <DataTable caption="Auditoria" rowKey={(r) => String(r.id)} rows={list} columns={[
              { key: "t", header: "Quando", cell: (r) => formatDateTime(r.occurred_at) },
              { key: "a", header: "Ação", cell: (r) => <Tag plain>{r.action}</Tag> },
              { key: "r", header: "Recurso", cell: (r) => <span className="text-xs" style={{ fontFamily: "monospace" }}>{r.resource_type}:{r.resource_id?.slice(0, 8)}</span> },
              { key: "u", header: "Autor", cell: (r) => <span className="text-xs" style={{ fontFamily: "monospace" }}>{r.actor_id ? r.actor_id.slice(0, 8) : "sistema"}</span> },
              { key: "c", header: "Contexto", cell: (r) => <span className="text-xs">{Object.keys(r.context ?? {}).length ? JSON.stringify(r.context).slice(0, 120) : "—"}</span> },
            ]} />
          )}
        </DataView>
        <div className="pagination">
          <span>Página {page}</span>
          <span className="row">
            {page > 1 && <Link className="btn btn-outline btn-sm" href={`/gestao/auditoria?${resource ? `recurso=${resource}&` : ""}pagina=${page - 1}`}>Anterior</Link>}
            {hasNext && <Link className="btn btn-outline btn-sm" href={`/gestao/auditoria?${resource ? `recurso=${resource}&` : ""}pagina=${page + 1}`}>Próxima</Link>}
          </span>
        </div>
      </Panel>
    </>
  );
}
