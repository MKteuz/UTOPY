import Link from "next/link";
import { DataTable, PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { ButtonLink } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { REQUEST_KIND_LABEL, REQUEST_STATUS_LABEL } from "@/domain/requests";
import { formatDate } from "@/lib/formatting";
import { REQUEST_STATUS_TONE } from "@/features/citizen/status";
import { requireCitizen } from "@/server/auth/guards";
import { listMyRequests } from "@/server/repositories/citizen";

const FILTERS = [["", "Todas"], ["abertas", "Em aberto"], ["rascunhos", "Rascunhos"], ["encerradas", "Encerradas"]] as const;

export default async function MyRequestsPage({ searchParams }: { searchParams: Promise<{ situacao?: string; aviso?: string }> }) {
  const guard = await requireCitizen("/cidadao/protocolos");
  if (!guard.ok) return null;
  const sp = await searchParams;
  const status = FILTERS.some(([k]) => k === sp.situacao) ? sp.situacao : "";
  const rows = await listMyRequests(guard.viewer.userId, { status, limit: 100 });
  return (
    <>
      <PageIntro title="Meus protocolos" description="Solicitações de serviço, problemas urbanos e pedidos de infraestrutura escolar." actions={<ButtonLink href="/cidadao/protocolos/novo" icon="plus">Nova solicitação</ButtonLink>} />
      {sp.aviso === "rascunho-excluido" && <Alert tone="success" live>Rascunho excluído.</Alert>}
      <nav className="segmented" aria-label="Filtrar por situação">
        {FILTERS.map(([k, label]) => (<Link key={k} href={k ? `/cidadao/protocolos?situacao=${k}` : "/cidadao/protocolos"} aria-current={status === k ? "page" : undefined}>{label}</Link>))}
      </nav>
      <Panel>
        <DataView result={rows} empty={status ? "Nenhuma solicitação nesta situação." : "Você ainda não tem solicitações."}>
          {(list) => (
            <DataTable caption="Meus protocolos" rowKey={(r) => r.id} rows={list} columns={[
              { key: "p", header: "Protocolo", cell: (r) => <Link className="row-link" href={`/cidadao/protocolos/${r.id}`}>{r.protocol_number ?? "Rascunho"}</Link> },
              { key: "t", header: "Assunto", cell: (r) => r.title },
              { key: "k", header: "Tipo", cell: (r) => <span className="text-xs">{REQUEST_KIND_LABEL[r.kind]}{r.service_categories ? ` · ${r.service_categories.name}` : ""}</span> },
              { key: "s", header: "Situação", cell: (r) => <Tag tone={REQUEST_STATUS_TONE[r.status]}>{REQUEST_STATUS_LABEL[r.status]}</Tag> },
              { key: "d", header: "Enviada em", cell: (r) => (r.submitted_at ? formatDate(r.submitted_at) : "—") },
            ]} />
          )}
        </DataView>
      </Panel>
    </>
  );
}
