import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/layouts/public-page";
import { DataView } from "@/components/feedback/data-state";
import { Tag } from "@/components/ui/tag";
import { formatDate } from "@/lib/formatting";
import { themeLabel } from "@/domain/themes";
import { WORK_FILTERS, WORK_STATUS_LABEL, WORK_STATUS_TONE, formatBRL } from "@/features/works";
import { listPublishedWorks } from "@/server/repositories/public-content";

export const metadata: Metadata = { title: "Obras" };

export default async function WorksPage({ searchParams }: { searchParams: Promise<{ situacao?: string }> }) {
  const { situacao } = await searchParams;
  const status = situacao && (WORK_FILTERS as readonly string[]).includes(situacao) ? situacao : undefined;
  const works = await listPublishedWorks(status);
  return (
    <PublicPage title="Obras e melhorias" crumbs={[{ href: "/obras", label: "Obras" }]}
      lead="Somente obras cadastradas com fonte verificável. O valor de referência de um edital é uma estimativa: ele não é o valor contratado nem o valor gasto. O percentual de andamento só aparece quando há critério e fonte.">
      <nav className="segmented" aria-label="Filtrar por situação">
        <Link href="/obras" aria-current={!status ? "page" : undefined}>Todas</Link>
        {WORK_FILTERS.map((s) => (
          <Link key={s} href={`/obras?situacao=${s}`} aria-current={status === s ? "page" : undefined}>{WORK_STATUS_LABEL[s]}</Link>
        ))}
      </nav>
      <DataView result={works} empty="Nenhuma obra publicada nesta situação. Obras só aparecem aqui após cadastro com fonte e revisão.">
        {(rows) => (
          <ul className="module-grid" style={{ listStyle: "none" }}>
            {rows.map((w) => (
              <li key={w.id}>
                <Link className="module-card" href={`/obras/${w.id}`}>
                  <span className="row" style={{ gap: 6 }}>
                    <Tag tone={WORK_STATUS_TONE[w.status]}>{WORK_STATUS_LABEL[w.status] ?? w.status}</Tag>
                    <Tag plain>{themeLabel(w.category)}</Tag>
                  </span>
                  <div><h3>{w.title}</h3><p>{w.location_text ?? "Sem localização informada"}</p></div>
                  <div className="stack-sm">
                    {w.contracted_value !== null ? <span className="text-sm"><strong>Valor contratado:</strong> {formatBRL(w.contracted_value)}</span>
                      : w.reference_value !== null ? <span className="text-sm"><strong>Valor de referência:</strong> {formatBRL(w.reference_value)}</span>
                      : <span className="text-xs muted">Valor não informado na fonte</span>}
                    {w.progress_percent !== null ? (
                      <>
                        <div className="progress" role="progressbar" aria-valuenow={w.progress_percent} aria-valuemin={0} aria-valuemax={100} aria-label="Andamento"><span style={{ width: `${w.progress_percent}%` }} /></div>
                        <span className="text-xs muted">{w.progress_percent}% · critério: {w.progress_criteria}</span>
                      </>
                    ) : <span className="text-xs muted">Andamento percentual não informado</span>}
                    <span className="text-xs muted">{w.info_date ? `Informação de ${formatDate(w.info_date)}` : `Atualizado em ${formatDate(w.updated_at)}`}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </DataView>
    </PublicPage>
  );
}
