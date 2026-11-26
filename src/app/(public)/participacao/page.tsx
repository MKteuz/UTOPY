import type { Metadata } from "next";
import { PublicPage } from "@/components/layouts/public-page";
import { ButtonLink } from "@/components/ui/button";
import { ProposalBrowser } from "@/features/participation/proposal-list";

export const metadata: Metadata = { title: "Propostas da comunidade" };

export default async function PublicParticipationPage({ searchParams }: { searchParams: Promise<{ tema?: string; ordem?: string; pagina?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);
  return (
    <PublicPage title="Propostas da comunidade" crumbs={[{ href: "/participacao", label: "Participação" }]}
      lead="Ideias publicadas por cidadãos, com apoios e comentários moderados. Proposta não é protocolo: para pedir um serviço, use Serviços."
      aside={<ButtonLink href="/cidadao/participacao" icon="plus">Publicar proposta</ButtonLink>}>
      <ProposalBrowser basePath="/participacao" topic={sp.tema} sort={sp.ordem === "apoios" ? "supports" : "recent"} page={page} />
    </PublicPage>
  );
}
