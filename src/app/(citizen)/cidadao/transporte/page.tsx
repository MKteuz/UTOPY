import { PageIntro } from "@/components/data-display";
import { PublicInfoSection } from "@/features/public-info";
import { requireCitizen } from "@/server/auth/guards";

export default async function CitizenTransport() {
  const guard = await requireCitizen("/cidadao/transporte");
  if (!guard.ok) return null;
  return (<><PageIntro title="Transporte" description="Linhas, horários e avisos validados." /><PublicInfoSection domain="transport" emptyText="Nenhuma informação de transporte validada até agora." /></>);
}
