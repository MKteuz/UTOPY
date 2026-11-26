import { PageIntro } from "@/components/data-display";
import { MapSection } from "@/features/map/map-section";
import { requireCitizen } from "@/server/auth/guards";

export default async function CitizenMap() {
  const guard = await requireCitizen("/cidadao/mapa");
  if (!guard.ok) return null;
  return (<><PageIntro title="Mapa" description="Pontos públicos com localização confirmada. Sua localização e a de outros cidadãos nunca aparecem aqui." /><MapSection /></>);
}
