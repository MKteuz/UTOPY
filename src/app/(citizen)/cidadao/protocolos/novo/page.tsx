import { RequestEntry } from "@/features/citizen/request-entry";
import { requireCitizen } from "@/server/auth/guards";

export default async function NewRequestPage({ searchParams }: { searchParams: Promise<{ tipo?: string; categoria?: string }> }) {
  const guard = await requireCitizen("/cidadao/protocolos/novo");
  if (!guard.ok) return null;
  const sp = await searchParams;
  const kind = sp.tipo === "school_infrastructure" ? "school_infrastructure" : "service_request";
  return <RequestEntry kind={kind} preselected={sp.categoria} showKindSwitch title="Nova solicitação"
    description="Escolha o tipo certo: cada um tem responsáveis e regras próprias. Revise tudo antes de enviar." />;
}
