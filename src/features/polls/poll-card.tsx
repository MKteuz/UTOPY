import Link from "next/link";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatDate, formatInteger } from "@/lib/formatting";
import { percentages, pollPhase, POLL_PHASE_LABEL, themeLabel } from "@/domain/themes";
import { votePollAction } from "@/server/actions/citizen";
import type { PollRow } from "@/server/repositories/engagement";

export type VoterState = "anonymous" | "citizen" | "unavailable";

/** Resultado com barras: percentuais calculados só a partir dos votos registrados. */
export function PollResults({ poll, mine }: { poll: PollRow; mine?: string }) {
  if (poll.participants === null) return <p className="text-sm muted">Os resultados desta enquete serão divulgados ao final.</p>;
  const votes = poll.options.map((o) => o.votes ?? 0);
  const pct = percentages(votes);
  const max = Math.max(...votes);
  return (
    <div className="stack-sm">
      <ul className="poll-results" aria-label="Resultado parcial">
        {poll.options.map((o, i) => (
          <li key={o.id} className="poll-result" data-mine={o.id === mine ? "true" : undefined} data-leading={max > 0 && votes[i] === max ? "true" : undefined}>
            <div className="poll-result-head">
              <strong>{o.label}{o.id === mine && <span className="sr-only"> (seu voto)</span>}</strong>
              <span>{pct[i]}% · {formatInteger(votes[i]!)} {votes[i] === 1 ? "voto" : "votos"}</span>
            </div>
            <div className="poll-bar" role="img" aria-label={`${pct[i]}%`}><span style={{ width: `${pct[i]}%` }} /></div>
          </li>
        ))}
      </ul>
      <p className="text-xs muted">
        {poll.participants === 0 ? "Ainda não há votos registrados." : `${formatInteger(poll.participants)} ${poll.participants === 1 ? "participante" : "participantes"} até agora.`}
      </p>
    </div>
  );
}

export function PollCard({ poll, mine, voter, detailHref, compact }: {
  poll: PollRow; mine?: string; voter: VoterState; detailHref?: string; compact?: boolean;
}) {
  const phase = pollPhase(poll);
  const canVote = phase === "open" && !mine && voter === "citizen";
  return (
    <article className="panel poll-card" aria-labelledby={`poll-${poll.id}`}>
      <div className="row-between" style={{ alignItems: "flex-start" }}>
        <span className="row" style={{ gap: 6 }}>
          <Tag plain>{themeLabel(poll.category)}</Tag>
          <Tag tone={phase === "open" ? "success" : phase === "scheduled" ? "info" : "neutral"}>{POLL_PHASE_LABEL[phase]}</Tag>
        </span>
        {poll.participants !== null && <span className="text-xs muted">{formatInteger(poll.participants)} {poll.participants === 1 ? "participante" : "participantes"}</span>}
      </div>
      <div className="stack-sm">
        {poll.description && <p className="eyebrow" style={{ margin: 0 }}>{poll.description}</p>}
        <h3 id={`poll-${poll.id}`} style={{ fontSize: "var(--text-xl)", fontWeight: 400, lineHeight: 1.3 }}>
          {detailHref ? <Link className="link" href={detailHref}>{poll.title}</Link> : poll.title}
        </h3>
      </div>
      {!compact && poll.context && <p className="text-sm muted">{poll.context}</p>}

      {canVote ? (
        <ActionForm action={votePollAction} className="stack">
          <input type="hidden" name="pollId" value={poll.id} />
          <fieldset className="poll-options">
            <legend className="sr-only">Escolha uma alternativa</legend>
            {poll.options.map((o) => (
              <label key={o.id}><input type="radio" name="optionId" value={o.id} required />{o.label}</label>
            ))}
          </fieldset>
          <div className="row"><SubmitButton pendingLabel="Registrando voto…">Votar</SubmitButton><span className="text-xs muted">Um voto por conta. Não é possível alterar depois.</span></div>
        </ActionForm>
      ) : (
        <>
          {mine && <p className="text-sm">Você votou em <strong>{poll.options.find((o) => o.id === mine)?.label}</strong>. Obrigado por participar.</p>}
          {phase === "open" && !mine && voter === "anonymous" && (
            <p className="text-sm"><Link className="link" href={`/entrar?next=${encodeURIComponent(detailHref ?? "/enquetes")}`}>Entre</Link> ou <Link className="link" href="/cadastro">crie uma conta</Link> para votar.</p>
          )}
          {phase === "open" && !mine && voter === "unavailable" && <p className="text-sm muted">Sua conta não pode votar no momento.</p>}
          <PollResults poll={poll} mine={mine} />
        </>
      )}

      <div className="poll-meta">
        {poll.opens_at && <span>Abertura: {formatDate(poll.opens_at)}</span>}
        {poll.closes_at && <span>{phase === "closed" ? "Encerrada em" : "Encerramento"}: {formatDate(poll.closes_at)}</span>}
      </div>
      {!compact && <p className="poll-note">Consulta comunitária informal. Não é decisão oficial nem pesquisa científica.</p>}
    </article>
  );
}
