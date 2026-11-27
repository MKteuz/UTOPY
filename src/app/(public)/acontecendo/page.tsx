import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/layouts/public-page";
import { DataView } from "@/components/feedback/data-state";
import { CLASSIFICATION_LABEL, CLASSIFICATIONS, THEME_LABEL, isTheme, type Classification } from "@/domain/themes";
import { TopicGrid } from "@/features/local/topic-card";
import { listLocalTopics } from "@/server/repositories/engagement";

export const metadata: Metadata = { title: "O que está acontecendo em São Lourenço?" };

const CATS = ["infraestrutura", "educacao", "alimentacao_escolar", "lazer", "seguranca", "geral"] as const;

export default async function HappeningPage({ searchParams }: { searchParams: Promise<{ tipo?: string; tema?: string }> }) {
  const sp = await searchParams;
  const classification = (CLASSIFICATIONS as readonly string[]).includes(sp.tipo ?? "") ? (sp.tipo as Classification) : undefined;
  const category = isTheme(sp.tema) ? sp.tema : undefined;
  const topics = await listLocalTopics({ classification, category });
  const href = (q: { tipo?: string; tema?: string }) => {
    const p = new URLSearchParams();
    Object.entries({ tipo: classification, tema: category, ...q }).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return s ? `/acontecendo?${s}` : "/acontecendo";
  };
  return (
    <PublicPage title="O que está acontecendo em São Lourenço?" crumbs={[{ href: "/acontecendo", label: "Acontecendo" }]}
      lead="Assuntos locais com fonte, data de publicação e data da última verificação. Cada item informa se é informação oficial, registro histórico, notícia ou proposta comunitária.">
      <div className="row-between">
        <nav className="segmented" aria-label="Tipo de informação">
          <Link href={href({ tipo: undefined })} aria-current={!classification ? "page" : undefined}>Todos</Link>
          {CLASSIFICATIONS.map((c) => <Link key={c} href={href({ tipo: c })} aria-current={classification === c ? "page" : undefined}>{CLASSIFICATION_LABEL[c]}</Link>)}
        </nav>
        <nav className="segmented" aria-label="Tema">
          <Link href={href({ tema: undefined })} aria-current={!category ? "page" : undefined}>Todos os temas</Link>
          {CATS.map((c) => <Link key={c} href={href({ tema: c })} aria-current={category === c ? "page" : undefined}>{THEME_LABEL[c]}</Link>)}
        </nav>
      </div>
      <DataView result={topics} empty="Nenhum assunto publicado com esses filtros.">
        {(rows) => <TopicGrid topics={rows} />}
      </DataView>
      <p className="text-sm muted">
        O Utopy é um projeto independente e não é canal oficial da Prefeitura. Os assuntos resumem documentos públicos; em caso de dúvida, vale sempre o documento original indicado em cada página.
      </p>
    </PublicPage>
  );
}
