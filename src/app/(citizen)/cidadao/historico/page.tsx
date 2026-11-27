import Link from "next/link";
import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Tag } from "@/components/ui/tag";
import { formatDate, formatInteger } from "@/lib/formatting";
import { PROPOSAL_STATUS_LABEL, type ProposalStatus } from "@/domain/status";
import { requireCitizen } from "@/server/auth/guards";
import { getMyParticipation } from "@/server/repositories/engagement";

const MEAL_STATUS: Record<string, { label: string; tone: "neutral" | "success" | "warning" }> = {
  pending: { label: "Em moderação", tone: "warning" }, published: { label: "Publicada", tone: "success" }, hidden: { label: "Não publicada", tone: "neutral" },
};

export default async function HistoryPage() {
  const guard = await requireCitizen("/cidadao/historico");
  if (!guard.ok) return null;
  const h = await getMyParticipation(guard.viewer.userId);
  return (
    <>
      <PageIntro title="Histórico de participação" description="Tudo o que você fez na plataforma. Só você vê esta página; publicamente aparecem apenas números agregados e seu nome de exibição nos conteúdos que você publicou." />
      <div className="grid-2-even">
        <Panel title="Votos em enquetes" description="O voto é secreto: ninguém mais vê a sua escolha.">
          <DataView result={h.votes} compact empty="Você ainda não votou em enquetes." emptyAction={<Link className="btn btn-outline btn-sm" href="/enquetes">Ver enquetes</Link>}>
            {(rows) => <ul className="divider-list">{rows.map((v) => (
              <li key={v.poll_id} className="stack-sm"><Link className="link" href={`/enquetes/${v.poll_id}`}>{v.polls?.title ?? "Enquete"}</Link><span className="text-xs muted">Seu voto: {v.poll_options?.label} · {formatDate(v.created_at)}</span></li>
            ))}</ul>}
          </DataView>
        </Panel>
        <Panel title="Minhas propostas">
          <DataView result={h.proposals} compact empty="Você ainda não publicou propostas." emptyAction={<Link className="btn btn-outline btn-sm" href="/cidadao/participacao">Publicar proposta</Link>}>
            {(rows) => <ul className="divider-list">{rows.map((p) => (
              <li key={p.id} className="stack-sm"><span className="row-between"><Link className="link" href={`/participacao/${p.id}`}>{p.title}</Link><Tag plain>{PROPOSAL_STATUS_LABEL[p.status as ProposalStatus]}</Tag></span>
                <span className="text-xs muted">{formatInteger(p.support_count)} apoios · {formatInteger(p.comment_count)} comentários · {formatDate(p.created_at)}</span></li>
            ))}</ul>}
          </DataView>
        </Panel>
        <Panel title="Propostas que apoio">
          <DataView result={h.supports} compact empty="Você ainda não apoiou propostas.">
            {(rows) => <ul className="divider-list">{rows.map((s) => (
              <li key={s.proposal_id} className="stack-sm"><Link className="link" href={`/participacao/${s.proposal_id}`}>{s.proposals?.title ?? "Proposta"}</Link><span className="text-xs muted">Desde {formatDate(s.created_at)}</span></li>
            ))}</ul>}
          </DataView>
        </Panel>
        <Panel title="Meus comentários">
          <DataView result={h.comments} compact empty="Você ainda não comentou.">
            {(rows) => <ul className="divider-list">{rows.map((c) => (
              <li key={c.id} className="stack-sm"><span className="row-between"><Link className="link" href={`/participacao/${c.proposal_id}`}>{c.proposals?.title ?? "Proposta"}</Link>{c.is_hidden && <Tag tone="warning">Oculto pela moderação</Tag>}</span>
                <span className="text-sm">{c.body.length > 140 ? `${c.body.slice(0, 137)}…` : c.body}</span><span className="text-xs muted">{formatDate(c.created_at)}</span></li>
            ))}</ul>}
          </DataView>
        </Panel>
        <Panel title="Ideias de alimentação escolar">
          <DataView result={h.mealIdeas} compact empty="Você ainda não sugeriu ideias." emptyAction={<Link className="btn btn-outline btn-sm" href="/educacao#alimentacao">Sugerir</Link>}>
            {(rows) => <ul className="divider-list">{rows.map((m) => (
              <li key={m.id} className="row-between"><span className="text-sm">{m.title}</span><Tag tone={MEAL_STATUS[m.status]?.tone}>{MEAL_STATUS[m.status]?.label ?? m.status}</Tag></li>
            ))}</ul>}
          </DataView>
        </Panel>
        <Panel title="Ideias que apoio">
          <DataView result={h.mealSupports} compact empty="Você ainda não apoiou ideias de alimentação.">
            {(rows) => <ul className="divider-list">{rows.map((s) => (
              <li key={s.idea_id} className="row-between"><span className="text-sm">{s.meal_ideas?.title ?? "Ideia"}</span><span className="text-xs muted">{formatDate(s.created_at)}</span></li>
            ))}</ul>}
          </DataView>
        </Panel>
      </div>
      <p className="text-sm muted">Suas solicitações e protocolos ficam em <Link className="link" href="/cidadao/protocolos">Protocolos</Link>. Para editar nome e privacidade, use <Link className="link" href="/cidadao/perfil">Perfil</Link>.</p>
    </>
  );
}
