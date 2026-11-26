import type { Metadata } from "next";
import { PublicPage } from "@/components/layouts/public-page";
import { MapSection } from "@/features/map/map-section";

export const metadata: Metadata = { title: "Mapa" };

export default function MapPage() {
  return (
    <PublicPage title="Mapa" crumbs={[{ href: "/mapa", label: "Mapa" }]}
      lead="Pontos públicos com localização confirmada. Localização de cidadãos nunca é exibida. A lista abaixo traz exatamente as mesmas informações do mapa.">
      <MapSection />
    </PublicPage>
  );
}
