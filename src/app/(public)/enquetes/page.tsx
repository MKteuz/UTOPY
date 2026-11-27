import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/layouts/public-page";
import { DataView } from "@/components/feedback/data-state";
import { THEME_LABEL, isTheme } from "@/domain/themes";
import { PollCard } from "@/features/polls/poll-card";
import { getParticipant } from "@/server/auth/participant";
import { listMyVotes, listPolls } from "@/server/repositories/engagement";

export const metadata: Metadata = { title: "Enquetes da Cidade" };

const CATEGORIES = ["infraestrutura", "educacao", "alimentacao_escolar", "lazer", "saude", "seguranca", "meio_ambiente", "mobilidade", "cultura", "geral"] as const;

export default async function PollsPage({ searchParams }: { searchParams: Promise<{ categoria?: string; situacao?: string }> }) {
  const sp = await searchParams;
  const category = isTheme(sp.categoria) ? sp.categoria : undefined;
  const phase = sp.situacao === "encerradas" ? "closed" : "open";
  const [polls, who] = await Promise.all([listPolls({ category, phase }), getParticipant()]);
  const votes = who.userId ? await listMyVotes(who.userId) : null;
  const mine = new Map(votes?.state === "ok" ? votes.data.map((v) => [v.poll_id, v.option_id]) : []);
  const href = (q: { categoria?: string; situacao?: string }) => {
    const p = new URLSearchParams();
    const m = { categoria: category, situacao: phase === "closed" ? "encerradas" : undefined, ...q };
    Object.entries(m).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return s ? `/enquetes?${s}` : "/enquetes";
  };

  return (
    <PublicPage title="Enquetes da Cidade" crumbs={[{ href: "/enquetes", label: "Enquetes" }]}
      lead="Consultas comunitárias informais sobre assuntos de São Lourenço da Serra. Cada conta vota uma vez por enquete, e os resultados mostram somente votos registrados. Não são decisões oficiais nem pesquisas científicas.">
      <div className="row-between">
        <nav className="segmented" aria-label="Situação">
          <Link href={href({ situacao: undefined })} aria-current={phase === "open" ? "page" : undefined}>Abertas</Link>
          <Link href={href({ situacao: "encerradas" })} aria-current={phase === "closed" ? "page" : undefined}>Histórico de encerradas</Link>
        </nav>
        <nav className="segmented" aria-label="Filtrar por categoria">
          <Link href={href({ categoria: undefined })} aria-current={!category ? "page" : undefined}>Todas</Link>
          {CATEGORIES.map((c) => <Link key={c} href={href({ categoria: c })} aria-current={category === c ? "page" : undefined}>{THEME_LABEL[c]}</Link>)}
        </nav>
      </div>
      <DataView result={polls} empty={phase === "closed" ? "Nenhuma enquete encerrada ainda." : "Nenhuma enquete aberta nesta categoria."}>
        {(rows) => (
          <div className="grid-2-even">
            {rows.map((p) => <PollCard key={p.id} poll={p} mine={mine.get(p.id)} voter={who.state} detailHref={`/enquetes/${p.id}`} compact />)}
          </div>
        )}
      </DataView>
    </PublicPage>
  );
}
