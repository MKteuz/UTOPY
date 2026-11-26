import type { Metadata } from "next";
import { PublicPage } from "@/components/layouts/public-page";
import { PublicInfoSection } from "@/features/public-info";
import { Alert } from "@/components/feedback/alert";

export const metadata: Metadata = { title: "Saúde" };

export default function HealthPage() {
  return (
    <PublicPage title="Saúde" crumbs={[{ href: "/saude", label: "Saúde" }]} lead="Unidades, serviços e horários de funcionamento confirmados, com fonte e data de verificação.">
      <Alert tone="info" title="O Utopy não é um serviço de saúde">Não registramos sintomas, diagnósticos ou dados clínicos. Em emergências, ligue 192 (SAMU).</Alert>
      <PublicInfoSection domain="health" emptyText="Nenhuma informação de saúde foi verificada e publicada até agora." />
    </PublicPage>
  );
}
