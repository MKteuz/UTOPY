import { RequestEntry } from "@/features/citizen/request-entry";
import { requireCitizen } from "@/server/auth/guards";

export default async function UrbanReportPage() {
  const guard = await requireCitizen("/cidadao/problemas");
  if (!guard.ok) return null;
  return <RequestEntry kind="urban_report" showKindSwitch title="Relatar problema urbano"
    description="Buraco, iluminação, calçada, limpeza… Foto e localização são opcionais e nunca ficam públicas por padrão." />;
}
