import { PageIntro } from "@/components/data-display";
import { QueueTable, parseQueueFilters } from "@/features/staff/queue-table";
import { requireStaff } from "@/server/auth/guards";

export default async function QueuePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const guard = await requireStaff("/gestao/atendimento", "requests.read");
  if (!guard.ok) return null;
  const sp = await searchParams;
  const filters = parseQueueFilters({ situacao: "abertas", ...sp });
  return (
    <>
      <PageIntro title="Fila de atendimento" description="Triagem e acompanhamento das solicitações em aberto do seu escopo. Prioridades e prazos só seguem regras configuradas pelo município." />
      <QueueTable basePath="/gestao/atendimento" filters={filters} me={guard.viewer.userId} />
    </>
  );
}
