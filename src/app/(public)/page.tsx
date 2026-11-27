import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { Tag } from "@/components/ui/tag";
import { ActionRow } from "@/components/data-display";
import { DataView, stateLabel } from "@/components/feedback/data-state";
import type { DataState } from "@/domain/status";
import { formatDate, formatInteger } from "@/lib/formatting";
import { StatTile } from "@/components/data-display";
import { WORK_STATUS_LABEL, WORK_STATUS_TONE, formatBRL } from "@/features/works";
import { PollCard } from "@/features/polls/poll-card";
import { TopicGrid } from "@/features/local/topic-card";
import { MAP_KIND_LABEL } from "@/domain/themes";
import { getParticipant } from "@/server/auth/participant";
import {
  getParticipationStats, listFeaturedProposals, listLocalTopics, listMapPlaces, listMealIdeas, listMyVotes, listPolls, listRecentProposals,
} from "@/server/repositories/engagement";
import { isSupabaseConfigured } from "@/lib/env/public";
import {
  getInstitutionalSettings, listDataSources, listPublicDocuments, listPublicInfo, listPublicSchools,
  listPublishedNotices, listPublishedWorks, listActiveCategories,
} from "@/server/repositories/public-content";

export default async function HomePage() {
  const [settings, notices, works, docs, schools, health, transport, categories, sources] = await Promise.all([
    getInstitutionalSettings(), listPublishedNotices(3), listPublishedWorks(), listPublicDocuments(), listPublicSchools(),
    listPublicInfo("health"), listPublicInfo("transport"), listActiveCategories(), listDataSources(),
  ]);
  const [topics, stats, polls, featured, recent, places, meals, who] = await Promise.all([
    listLocalTopics({ limit: 6, featured: true }), getParticipationStats(), listPolls({ phase: "open" }), listFeaturedProposals(3),
    listRecentProposals(3), listMapPlaces(), listMealIdeas(), getParticipant(),
  ]);
  const votes = who.userId ? await listMyVotes(who.userId) : null;
  const mine = new Map(votes?.state === "ok" ? votes.data.map((v) => [v.poll_id, v.option_id]) : []);
  const featuredPolls = polls.state === "ok" ? polls.data.filter((p) => p.is_featured).slice(0, 2) : [];
  const issues = places.state === "ok" ? places.data.filter((p) => p.kind === "issue") : [];
  const ideas = featured.state === "ok" ? featured.data : recent.state === "ok" ? recent.data : [];
  const statOf = (k: "poll_participants" | "poll_votes" | "proposals" | "supports" | "comments" | "meal_supports") =>
    stats.state === "ok" ? { state: "ok" as const, data: stats.data[k] } : stats;
  const authorized = settings.state === "ok" && settings.data.channel_authorized;
  const worksWithLocation: DataState<unknown[]> =
    works.state === "ok" ? (works.data.some((w) => w.latitude !== null) ? { state: "ok", data: works.data.filter((w) => w.latitude !== null) } : { state: "empty" }) : works;

  const modules: { href: string; icon: IconName; title: string; text: string; result: DataState<unknown> }[] = [
    { href: "/servicos", icon: "inbox", title: "Serviços", text: "Categorias de solicitação disponíveis para abrir pelo portal.", result: categories },
    { href: "/avisos", icon: "megaphone", title: "Avisos", text: "Comunicados públicos com fonte e data de publicação.", result: notices },
    { href: "/obras", icon: "crane", title: "Obras", text: "Andamento, etapas e documentos de obras com origem verificável.", result: works },
    { href: "/transparencia", icon: "chart", title: "Transparência", text: "Documentos públicos e as fontes de dados de cada módulo.", result: docs },
    { href: "/educacao", icon: "school", title: "Educação", text: "Escolas, calendário, matrícula e comunicados para famílias.", result: schools },
    { href: "/saude", icon: "health", title: "Saúde", text: "Unidades, serviços e horários confirmados. Sem dados clínicos.", result: health },
    { href: "/transporte", icon: "bus", title: "Transporte", text: "Linhas, horários e avisos de transporte público validados.", result: transport },
    { href: "/mapa", icon: "map", title: "Mapa", text: "Obras e serviços com localização confirmada, com lista acessível.", result: worksWithLocation },
  ];

  const integrated = sources.state === "ok" ? sources.data.filter((s) => s.status === "active").length : 0;

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <span className="status-chip">
              <span className="dot" aria-hidden="true" />
              {authorized ? "Canal autorizado pela administração municipal" : "Projeto em preparação · ainda não é canal oficial da prefeitura"}
            </span>
            <h1 id="hero-title">Sua cidade. <em>Sua voz.</em> Seu futuro.</h1>
            <p className="hero-lead">
              O Utopy reúne solicitações, acompanhamento, informação pública e participação em um só lugar —
              pensado para quem vive em São Lourenço da Serra e para quem trabalha na administração municipal.
            </p>
            <div className="hero-actions">
              <ButtonLink href="/servicos" size="lg" iconAfter="arrow">Conhecer os serviços</ButtonLink>
              <ButtonLink href="/como-funciona" size="lg" variant="secondary">Como funciona</ButtonLink>
            </div>
          </div>

          <section className="panel panel-inverse hero-tasks" aria-labelledby="tasks-title">
            <div className="panel-head">
              <div>
                <h2 id="tasks-title" style={{ fontSize: "var(--text-xl)" }}>O que você pode fazer</h2>
                <p style={{ color: "var(--on-inverse-2)" }}>Com uma conta de cidadão. A leitura de informações públicas não exige cadastro.</p>
              </div>
            </div>
            <ul className="action-list">
              <ActionRow href="/cidadao/protocolos/novo" icon="inbox" title="Abrir uma solicitação" description="Escolha o serviço e acompanhe pelo protocolo" />
              <ActionRow href="/cidadao/problemas" icon="pin" title="Relatar problema urbano" description="Com foto e localização opcionais" />
              <ActionRow href="/cidadao/protocolos" icon="history" title="Acompanhar protocolos" description="Histórico, respostas e complementos" />
              <ActionRow href="/cidadao/acesso-informacao" icon="scale" title="Pedir acesso à informação" description="Fluxo próprio de LAI / e-SIC" />
              <ActionRow href="/cidadao/agendamentos" icon="calendar" title="Agendar atendimento" description="Quando houver agenda configurada" />
            </ul>
          </section>
        </div>
      </section>


      <section className="section" aria-labelledby="acontecendo-title" style={{ paddingTop: 0 }}>
        <div className="wrap stack">
          <div className="section-head">
            <div>
              <p className="eyebrow">São Lourenço da Serra</p>
              <h2 id="acontecendo-title">O que está acontecendo em São Lourenço?</h2>
              <p>Assuntos locais com fonte e data de verificação. Abra cada cartão para ver os documentos originais e as atualizações.</p>
            </div>
            <Link className="btn btn-outline" href="/acontecendo">Ver todos os assuntos</Link>
          </div>
          <DataView result={topics} empty="Nenhum assunto local publicado ainda.">
            {(rows) => <TopicGrid topics={rows} />}
          </DataView>
        </div>
      </section>

      <section className="section" aria-labelledby="participacao-title" style={{ paddingTop: 0 }}>
        <div className="wrap stack">
          <div className="section-head">
            <div>
              <p className="eyebrow">Participação</p>
              <h2 id="participacao-title">Enquetes em destaque</h2>
              <p>Consultas comunitárias informais. Os números abaixo contam apenas participações registradas de fato.</p>
            </div>
            <Link className="btn btn-outline" href="/enquetes">Todas as enquetes</Link>
          </div>
          <ul className="stat-strip">
            <li><StatTile label="Pessoas que já votaram em enquetes" icon="poll" result={statOf("poll_participants")} href="/enquetes" /></li>
            <li><StatTile label="Votos registrados" icon="check" result={statOf("poll_votes")} href="/enquetes" /></li>
            <li><StatTile label="Propostas publicadas" icon="bulb" result={statOf("proposals")} href="/participacao" /></li>
            <li><StatTile label="Apoios a propostas" icon="heart" result={statOf("supports")} href="/participacao" /></li>
            <li><StatTile label="Comentários publicados" icon="message" result={statOf("comments")} href="/participacao" /></li>
          </ul>
          {featuredPolls.length > 0 ? (
            <div className="grid-2-even">
              {featuredPolls.map((p) => <PollCard key={p.id} poll={p} mine={mine.get(p.id)} voter={who.state} detailHref={`/enquetes/${p.id}`} compact />)}
            </div>
          ) : <DataView result={polls.state === "ok" ? { state: "empty" as const } : polls} empty="Nenhuma enquete aberta no momento.">{() => null}</DataView>}
        </div>
      </section>

      <section className="section" aria-labelledby="modulos-title" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="section-head">
            <div>
              <p className="eyebrow">Informação pública</p>
              <h2 id="modulos-title">O que já está disponível</h2>
              <p>Cada módulo mostra a situação real da sua fonte. Nada é preenchido com exemplos: sem fonte verificada, o módulo aparece como não integrado.</p>
            </div>
          </div>
          <ul className="module-grid" style={{ listStyle: "none" }}>
            {modules.map((m) => {
              const s = stateLabel(m.result);
              return (
                <li key={m.href}>
                  <Link className="module-card" href={m.href}>
                    <span className="icon-circle"><Icon name={m.icon} /></span>
                    <div>
                      <h3>{m.title}</h3>
                      <p>{m.text}</p>
                    </div>
                    <span className="row-between">
                      <Tag tone={s.tone}>{s.text}</Tag>
                      <Icon name="arrow" size="sm" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>


      <section className="section" aria-labelledby="obras-title" style={{ paddingTop: 0 }}>
        <div className="wrap grid-2-even">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2 id="obras-title">Obras e melhorias em acompanhamento</h2>
                <p>Situação conforme a última publicação oficial localizada.</p>
              </div>
              <Link className="btn btn-quiet btn-sm" href="/obras">Ver obras</Link>
            </div>
            <DataView result={works} compact empty="Nenhuma obra publicada.">
              {(rows) => (
                <ul className="divider-list">
                  {rows.slice(0, 4).map((w) => (
                    <li key={w.id} className="stack-sm">
                      <span className="row-between"><Link className="link" href={`/obras/${w.id}`}>{w.title}</Link><Tag tone={WORK_STATUS_TONE[w.status]}>{WORK_STATUS_LABEL[w.status] ?? w.status}</Tag></span>
                      <span className="text-xs muted">{w.location_text ?? "Local não informado"}{w.reference_value !== null ? ` · valor de referência ${formatBRL(w.reference_value)}` : ""}</span>
                    </li>
                  ))}
                </ul>
              )}
            </DataView>
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>Problemas urbanos que merecem atenção</h2>
                <p>Situações registradas em documentos públicos ou na imprensa. Nenhuma localização de cidadão é exibida.</p>
              </div>
              <Link className="btn btn-quiet btn-sm" href="/mapa">Ver no mapa</Link>
            </div>
            {issues.length ? (
              <ul className="divider-list">
                {issues.map((p) => (
                  <li key={p.id} className="stack-sm">
                    {p.local_topics ? <Link className="link" href={`/acontecendo/${p.local_topics.slug}`}>{p.name}</Link> : <strong className="text-sm">{p.name}</strong>}
                    <span className="text-xs muted">{MAP_KIND_LABEL[p.kind]}{p.description ? ` · ${p.description}` : ""}</span>
                  </li>
                ))}
              </ul>
            ) : <DataView result={places.state === "ok" ? { state: "empty" as const } : places} compact empty="Nenhum problema documentado publicado.">{() => null}</DataView>}
            <p className="text-sm" style={{ marginTop: 14 }}><Link className="link" href="/cidadao/problemas">Relatar um problema urbano</Link></p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="sugestoes-title" style={{ paddingTop: 0 }}>
        <div className="wrap grid-2-even">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2 id="sugestoes-title">Sugestões de moradores</h2>
                <p>{featured.state === "ok" ? "Propostas com mais apoios e comentários." : "Propostas publicadas pela comunidade."}</p>
              </div>
              <Link className="btn btn-quiet btn-sm" href="/participacao">Ver propostas</Link>
            </div>
            {ideas.length ? (
              <ul className="divider-list">
                {ideas.map((p) => (
                  <li key={p.id} className="stack-sm">
                    <Link className="link" href={`/participacao/${p.id}`}>{p.title}</Link>
                    <span className="text-xs muted">{p.topic_name} · {formatInteger(p.support_count)} {p.support_count === 1 ? "apoio" : "apoios"} · {formatInteger(p.comment_count)} {p.comment_count === 1 ? "comentário" : "comentários"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <DataView result={recent.state === "ok" || recent.state === "empty" ? { state: "empty" as const } : recent} compact
                empty="Ainda não há propostas publicadas. A primeira pode ser a sua."
                emptyAction={<Link className="btn btn-primary btn-sm" href="/cidadao/participacao">Publicar proposta</Link>}>{() => null}</DataView>
            )}
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>Educação e alimentação escolar</h2>
                <p>Escolas, comunicados e ideias da comunidade para as refeições.</p>
              </div>
              <Link className="btn btn-quiet btn-sm" href="/educacao">Ver educação</Link>
            </div>
            <DataView result={meals} compact empty="Nenhuma ideia publicada.">
              {(rows) => (
                <ul className="divider-list">
                  {rows.slice(0, 4).map((m) => (
                    <li key={m.id} className="row-between">
                      <span className="text-sm">{m.title}</span>
                      <span className="text-xs muted">{formatInteger(m.support_count)} {m.support_count === 1 ? "apoio" : "apoios"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </DataView>
            <p className="text-xs muted" style={{ marginTop: 14 }}>Sugestões comunitárias, sujeitas à avaliação de nutricionistas. Não são o cardápio oficial.</p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="avisos-title" style={{ paddingTop: 0 }}>
        <div className="wrap grid-2">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2 id="avisos-title">Avisos recentes</h2>
                <p>Somente comunicados aprovados e publicados.</p>
              </div>
              <Link className="btn btn-quiet btn-sm" href="/avisos">Ver todos</Link>
            </div>
            <DataView result={notices} compact>
              {(rows) => (
                <ul className="divider-list">
                  {rows.map((n) => (
                    <li key={n.id}>
                      <Link className="link" href={`/avisos/${n.id}`}>{n.title}</Link>
                      <p className="text-sm muted">{formatDate(n.published_at)}{n.summary ? ` · ${n.summary}` : ""}</p>
                    </li>
                  ))}
                </ul>
              )}
            </DataView>
          </div>

          <div className="panel panel-muted">
            <div className="panel-head">
              <div>
                <h2>Situação do projeto</h2>
                <p>Transparência sobre o que está conectado hoje.</p>
              </div>
            </div>
            <ul className="divider-list text-sm">
              <li className="row-between"><span>Canal oficial da prefeitura</span><Tag tone={authorized ? "success" : "warning"}>{authorized ? "Autorizado" : "Não autorizado"}</Tag></li>
              <li className="row-between"><span>Banco de dados e contas</span><Tag tone={isSupabaseConfigured() ? "success" : "warning"}>{isSupabaseConfigured() ? "Conectado" : "Configuração pendente"}</Tag></li>
              <li className="row-between"><span>Fontes oficiais integradas</span><Tag tone={integrated > 0 ? "success" : "neutral"}>{sources.state === "not_configured" ? "Não integrado" : `${integrated}`}</Tag></li>
              <li className="row-between"><span>Login gov.br</span><Tag>Não integrado</Tag></li>
            </ul>
            <p className="text-sm muted" style={{ marginTop: 14 }}>
              Até a autorização formal, solicitações registradas aqui não substituem os canais oficiais de atendimento do município.
            </p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="como-title" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="section-head">
            <div>
              <p className="eyebrow">Como funciona</p>
              <h2 id="como-title">Do pedido à resposta, com histórico</h2>
            </div>
            <Link className="btn btn-outline" href="/como-funciona">Entender os fluxos</Link>
          </div>
          <ol className="steps-grid">
            <li><h3>Você registra</h3><p className="text-sm muted">Escolhe o tipo certo — solicitação, problema urbano, pedido de informação ou proposta — e revisa antes de enviar.</p></li>
            <li><h3>O número é gerado</h3><p className="text-sm muted">O protocolo só existe quando o registro é gravado de fato no banco de dados.</p></li>
            <li><h3>A equipe responsável trata</h3><p className="text-sm muted">Triagem, encaminhamento e respostas ficam no histórico, com o que pode ser compartilhado com você.</p></li>
            <li><h3>Você acompanha</h3><p className="text-sm muted">Avisos a cada mudança de situação e possibilidade de complementar quando a equipe pedir.</p></li>
          </ol>
        </div>
      </section>
    </>
  );
}
