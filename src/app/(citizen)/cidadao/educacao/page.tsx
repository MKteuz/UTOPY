import Link from "next/link";
import { PageIntro } from "@/components/data-display";
import { EducationPublic } from "@/features/education/education-public";
import { requireCitizen } from "@/server/auth/guards";

export default async function CitizenEducation() {
  const guard = await requireCitizen("/cidadao/educacao");
  if (!guard.ok) return null;
  return (<><PageIntro title="Educação" description="Calendário, escolas, matrícula e comunicados. Para problemas de estrutura em uma escola, abra uma solicitação de infraestrutura escolar." actions={<Link className="btn btn-secondary" href="/cidadao/protocolos/novo?tipo=school_infrastructure">Relatar problema em escola</Link>} /><EducationPublic /></>);
}
