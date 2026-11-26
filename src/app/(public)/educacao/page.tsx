import type { Metadata } from "next";
import { PublicPage } from "@/components/layouts/public-page";
import { EducationPublic } from "@/features/education/education-public";

export const metadata: Metadata = { title: "Educação" };

export default function EducationPage() {
  return (
    <PublicPage title="Educação" crumbs={[{ href: "/educacao", label: "Educação" }]}
      lead="Calendário escolar, escolas, matrícula, transporte e alimentação escolar — publicados pela Secretaria de Educação e pelas escolas, sempre com fonte. Nenhum dado individual de estudantes.">
      <EducationPublic />
    </PublicPage>
  );
}
