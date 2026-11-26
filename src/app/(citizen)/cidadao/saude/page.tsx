import { PageIntro } from "@/components/data-display";
import { PublicInfoSection } from "@/features/public-info";
import { requireCitizen } from "@/server/auth/guards";

export default async function CitizenHealth() {
  const guard = await requireCitizen("/cidadao/saude");
  if (!guard.ok) return null;
  return (<><PageIntro title="Saúde" description="Informações públicas verificadas. O Utopy não registra dados clínicos. Emergência: 192." /><PublicInfoSection domain="health" emptyText="Nenhuma informação de saúde verificada até agora." /></>);
}
