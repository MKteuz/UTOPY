import { PageIntro } from "@/components/data-display";
import { QueueTable, parseQueueFilters } from "@/features/staff/queue-table";
import { requireStaff } from "@/server/auth/guards";

export default async function AllRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const guard = await requireStaff("/gestao/protocolos", "requests.read");
  if (!guard.ok) return null;
  const sp = await searchParams;
  return (
    <>
      <PageIntro title="Protocolos" description="Todos os registros do seu escopo, incluindo encerrados. Busca por número ou assunto." />
      <QueueTable basePath="/gestao/protocolos" filters={parseQueueFilters(sp)} me={guard.viewer.userId} />
    </>
  );
}
