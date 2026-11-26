import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/layouts/public-page";
import { DataView } from "@/components/feedback/data-state";
import { Tag } from "@/components/ui/tag";
import { formatDate } from "@/lib/formatting";
import { listPublishedNotices } from "@/server/repositories/public-content";

export const metadata: Metadata = { title: "Avisos" };
const TOPICS: Record<string, string> = { general: "Geral", education: "Educação", health: "Saúde", transport: "Transporte", works: "Obras", services: "Serviços" };

export default async function NoticesPage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const { tema } = await searchParams;
  const topic = tema && tema in TOPICS ? tema : undefined;
  const notices = await listPublishedNotices(50, topic);
  return (
    <PublicPage title="Avisos" crumbs={[{ href: "/avisos", label: "Avisos" }]} lead="Comunicados revisados e aprovados por uma pessoa diferente de quem escreveu. Cada aviso mostra fonte e data.">
      <nav className="segmented" aria-label="Filtrar por tema">
        <Link href="/avisos" aria-current={!topic ? "page" : undefined}>Todos</Link>
        {Object.entries(TOPICS).map(([k, v]) => (<Link key={k} href={`/avisos?tema=${k}`} aria-current={topic === k ? "page" : undefined}>{v}</Link>))}
      </nav>
      <section className="panel">
        <DataView result={notices} empty={topic ? "Nenhum aviso publicado neste tema." : "Nenhum aviso publicado até agora."}>
          {(rows) => (
            <ul className="divider-list">
              {rows.map((n) => (
                <li key={n.id} className="stack-sm">
                  <span className="row"><Tag plain>{TOPICS[n.topic] ?? n.topic}</Tag><span className="text-xs muted">{formatDate(n.published_at)}</span>{n.corrected_at && <Tag tone="warning">Corrigido</Tag>}</span>
                  <Link className="link" href={`/avisos/${n.id}`} style={{ fontSize: "var(--text-lg)" }}>{n.title}</Link>
                  {n.summary && <p className="text-sm muted">{n.summary}</p>}
                </li>
              ))}
            </ul>
          )}
        </DataView>
      </section>
    </PublicPage>
  );
}
