import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/layouts/public-page";
import { DataView } from "@/components/feedback/data-state";
import { Icon } from "@/components/ui/icon";
import { EducationPublic } from "@/features/education/education-public";
import { MealIdeas } from "@/features/education/meal-ideas";
import { TopicGrid } from "@/features/local/topic-card";
import { PollCard } from "@/features/polls/poll-card";
import { getParticipant } from "@/server/auth/participant";
import { listLocalTopics, listMapPlaces, listMyVotes, listPolls } from "@/server/repositories/engagement";

export const metadata: Metadata = { title: "Educação" };

export default async function EducationPage() {
  const [eduTopics, mealTopics, places, eduPolls, mealPolls, who] = await Promise.all([
    listLocalTopics({ category: "educacao" }), listLocalTopics({ category: "alimentacao_escolar" }), listMapPlaces(),
    listPolls({ category: "educacao", phase: "open" }), listPolls({ category: "alimentacao_escolar", phase: "open" }), getParticipant(),
  ]);
  const votes = who.userId ? await listMyVotes(who.userId) : null;
  const mine = new Map(votes?.state === "ok" ? votes.data.map((v) => [v.poll_id, v.option_id]) : []);
  const schools = places.state === "ok" ? places.data.filter((p) => p.kind === "school") : [];
  const polls = [...(eduPolls.state === "ok" ? eduPolls.data : []), ...(mealPolls.state === "ok" ? mealPolls.data : [])];

  return (
    <PublicPage title="Educação" crumbs={[{ href: "/educacao", label: "Educação" }]}
      lead="Escolas, comunicados, calendário, transporte, projetos e alimentação escolar, sempre com fonte. Nenhum dado individual de estudantes é publicado.">
      <nav className="segmented" aria-label="Nesta página">
        <a href="#escolas">Escolas</a><a href="#comunicados">Comunicados</a><a href="#calendario">Calendário e transporte</a>
        <a href="#alimentacao">Alimentação escolar</a><a href="#enquetes-educacao">Enquetes</a>
      </nav>

      <section id="escolas" className="grid-2" aria-labelledby="escolas-title">
        <div className="panel">
          <div className="panel-head"><div><h2 id="escolas-title">Escolas no mapa</h2><p>Unidades identificadas no OpenStreetMap. A lista oficial completa é da Secretaria de Educação.</p></div>
            <Link className="btn btn-quiet btn-sm" href="/mapa">Abrir mapa</Link></div>
          {schools.length ? (
            <ul className="divider-list">
              {schools.map((s) => <li key={s.id} className="stack-sm"><strong className="text-sm">{s.name}</strong><span className="text-xs muted">{s.description} · Coordenada: {s.coordinates_source}</span></li>)}
            </ul>
          ) : <DataView result={places.state === "ok" ? { state: "empty" as const } : places} compact empty="Nenhuma escola com localização publicada.">{() => null}</DataView>}
        </div>
        <div className="panel panel-muted stack-sm">
          <h2 style={{ fontSize: "var(--text-xl)" }}>Secretaria Municipal de Educação</h2>
          <p className="text-sm">Rua Ivone Pires Gonçalves Guimarães, 300 — Centro · (11) 4687-2700 · das 8h às 17h.</p>
          <p className="text-xs muted">Fonte: página da Secretaria no portal da Prefeitura (atualizada em 21/11/2024).</p>
          <a className="link text-sm" href="https://saolourencodaserra.sp.gov.br/novo/diretorias/educacao-e-cultura/" target="_blank" rel="noopener noreferrer">Página oficial da Secretaria <Icon name="arrowUpRight" size="sm" /></a>
        </div>
      </section>

      <section id="comunicados" className="stack" aria-labelledby="comunicados-title">
        <h2 id="comunicados-title" style={{ fontSize: "var(--text-xl)" }}>Comunicados e assuntos da educação</h2>
        <DataView result={eduTopics} empty="Nenhum assunto de educação publicado.">{(rows) => <TopicGrid topics={rows} />}</DataView>
      </section>

      <div id="calendario"><EducationPublic /></div>

      <section id="alimentacao" className="stack" aria-labelledby="alimentacao-title">
        <div>
          <p className="eyebrow">Alimentação escolar</p>
          <h2 id="alimentacao-title" style={{ fontSize: "var(--text-2xl)" }}>Mais sabor, mais produtores locais</h2>
          <p className="text-sm muted">O cardápio é responsabilidade das nutricionistas da rede. Aqui a comunidade apoia e sugere ideias para elas avaliarem.</p>
        </div>
        <DataView result={mealTopics} empty="Nenhum assunto de alimentação escolar publicado." compact>{(rows) => <TopicGrid topics={rows} />}</DataView>
        <MealIdeas />
      </section>

      <section id="enquetes-educacao" className="stack" aria-labelledby="enq-title">
        <h2 id="enq-title" style={{ fontSize: "var(--text-xl)" }}>Enquetes sobre educação</h2>
        {polls.length ? (
          <div className="grid-2-even">{polls.map((p) => <PollCard key={p.id} poll={p} mine={mine.get(p.id)} voter={who.state} detailHref={`/enquetes/${p.id}`} compact />)}</div>
        ) : <p className="text-sm muted">Nenhuma enquete de educação aberta agora. <Link className="link" href="/enquetes?situacao=encerradas">Ver histórico</Link>.</p>}
      </section>
    </PublicPage>
  );
}
