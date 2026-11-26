import type { Metadata } from "next";
import { PublicPage } from "@/components/layouts/public-page";
import { PublicInfoSection } from "@/features/public-info";

export const metadata: Metadata = { title: "Transporte" };

export default function TransportPage() {
  return (
    <PublicPage title="Transporte" crumbs={[{ href: "/transporte", label: "Transporte" }]} lead="Linhas, horários e avisos de transporte público, publicados apenas após validação da fonte.">
      <PublicInfoSection domain="transport" emptyText="Nenhuma informação de transporte foi validada e publicada até agora." />
    </PublicPage>
  );
}
