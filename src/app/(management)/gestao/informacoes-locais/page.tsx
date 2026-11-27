import Link from "next/link";
import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatDate } from "@/lib/formatting";
import { PUBLICATION_STATUS_LABEL, type PublicationStatus } from "@/domain/status";
import { CLASSIFICATIONS, CLASSIFICATION_LABEL, MAP_KIND_LABEL, THEMES, THEME_LABEL, type Classification } from "@/domain/themes";
import {
  addTopicSourceAction, addTopicUpdateAction, createMapPlaceAction, removeTopicSourceAction, saveTopicAction, setMapPlaceStatusAction, setTopicStatusAction,
} from "@/server/actions/engagement";
import { requireStaff } from "@/server/auth/guards";
import { runList } from "@/server/repositories/query";

type Topic = {
  id: string; slug: string; title: string; summary: string; body: string; classification: string; category: string; location_text: string | null;
  published_on: string; verified_on: string; is_featured: boolean; related_poll_id: string | null; related_work_id: string | null; publication_status: string;
  local_topic_sources: { id: string; title: string; publisher: string; url: string }[];
};
type Place = { id: string; name: string; kind: string; latitude: number; longitude: number; coordinates_source: string; publication_status: string; verified_on: string };

const today = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

export default async function LocalInfoPage({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  const guard = await requireStaff("/gestao/informacoes-locais", "notices.approve");
  if (!guard.ok) return null;
  const { editar } = await searchParams;
  const [topics, places, polls, works] = await Promise.all([
    runList<Topic>((db) => db.from("local_topics").select("id, slug, title, summary, body, classification, category, location_text, published_on, verified_on, is_featured, related_poll_id, related_work_id, publication_status, local_topic_sources(id, title, publisher, url)").order("published_on", { ascending: false })),
    runList<Place>((db) => db.from("map_places").select("id, name, kind, latitude, longitude, coordinates_source, publication_status, verified_on").order("kind").order("name")),
    runList<{ id: string; title: string }>((db) => db.from("polls").select("id, title").neq("status", "archived").order("created_at", { ascending: false })),
    runList<{ id: string; title: string }>((db) => db.from("works").select("id, title").order("title")),
  ]);
  const editing = topics.state === "ok" ? topics.data.find((t) => t.id === editar) : undefined;
  const pollOpts = [{ value: "", label: "Nenhuma" }, ...(polls.state === "ok" ? polls.data.map((p) => ({ value: p.id, label: p.title.slice(0, 80) })) : [])];
  const workOpts = [{ value: "", label: "Nenhuma" }, ...(works.state === "ok" ? works.data.map((w) => ({ value: w.id, label: w.title.slice(0, 80) })) : [])];

  return (
    <>
      <PageIntro title="Informação local e mapa" description="Assuntos de “O que está acontecendo em São Lourenço?”, suas fontes e os pontos do mapa. Nada é publicado sem fonte com link; coordenadas sempre com origem informada." />

      <Panel title="Assuntos locais">
        <DataView result={topics} empty="Nenhum assunto cadastrado.">
          {(rows) => (
            <ul className="divider-list">
              {rows.map((t) => (
                <li key={t.id} className="stack-sm">
                  <span className="row-between" style={{ alignItems: "flex-start" }}>
                    <span className="stack-sm"><strong>{t.title}</strong>
                      <span className="text-xs muted">{CLASSIFICATION_LABEL[t.classification as Classification]} · {THEME_LABEL[t.category as keyof typeof THEME_LABEL] ?? t.category} · publicado na origem em {formatDate(t.published_on)} · verificado em {formatDate(t.verified_on)} · {t.local_topic_sources.length} fonte(s)</span></span>
                    <Tag tone={t.publication_status === "published" ? "success" : "neutral"}>{PUBLICATION_STATUS_LABEL[t.publication_status as PublicationStatus]}</Tag>
                  </span>
                  <span className="row">
                    <Link className="btn btn-outline btn-sm" href={`/gestao/informacoes-locais?editar=${t.id}#editor`}>Editar e fontes</Link>
                    {t.publication_status === "published" && <Link className="btn btn-quiet btn-sm" href={`/acontecendo/${t.slug}`}>Ver página</Link>}
                    <ActionForm action={setTopicStatusAction} className="row">
                      <input type="hidden" name="topicId" value={t.id} />
                      <input type="hidden" name="status" value={t.publication_status === "published" ? "draft" : "published"} />
                      <SubmitButton size="sm" variant={t.publication_status === "published" ? "quiet" : "primary"}>{t.publication_status === "published" ? "Despublicar" : "Publicar"}</SubmitButton>
                    </ActionForm>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DataView>
      </Panel>

      <div className="grid-2-even" id="editor">
        <Panel title={editing ? "Editar assunto" : "Novo assunto"} description="Classifique com honestidade: documento oficial, registro histórico, notícia ou proposta comunitária.">
          <ActionForm action={saveTopicAction} resetOnSuccess={!editing} key={editing?.id ?? "novo"}>
            {editing && <input type="hidden" name="topicId" value={editing.id} />}
            <TextField id="t-title" name="title" label="Título" maxLength={160} defaultValue={editing?.title} />
            <TextField id="t-slug" name="slug" label="Endereço (slug)" maxLength={80} defaultValue={editing?.slug} hint="Ex.: obras-da-praca. Aparece em /acontecendo/…" />
            <TextArea id="t-summary" name="summary" label="Resumo" rows={2} maxLength={400} defaultValue={editing?.summary} />
            <TextArea id="t-body" name="body" label="Texto" rows={8} maxLength={8000} defaultValue={editing?.body} hint="Descreva somente o que as fontes dizem. Não invente valores, datas ou depoimentos." />
            <div className="grid-2-even">
              <SelectField id="t-class" name="classification" label="Classificação" defaultValue={editing?.classification} options={CLASSIFICATIONS.map((c) => ({ value: c, label: CLASSIFICATION_LABEL[c] }))} />
              <SelectField id="t-cat" name="category" label="Tema" defaultValue={editing?.category} options={THEMES.map((c) => ({ value: c, label: THEME_LABEL[c] }))} />
              <TextField id="t-pub" name="publishedOn" type="date" label="Publicação na origem" defaultValue={editing?.published_on} />
              <TextField id="t-ver" name="verifiedOn" type="date" label="Última verificação" defaultValue={editing?.verified_on ?? today()} />
            </div>
            <TextField id="t-loc" name="locationText" label="Local" optional maxLength={160} defaultValue={editing?.location_text ?? ""} />
            <div className="grid-2-even">
              <SelectField id="t-poll" name="relatedPollId" label="Enquete relacionada" optional defaultValue={editing?.related_poll_id ?? ""} options={pollOpts} />
              <SelectField id="t-work" name="relatedWorkId" label="Obra relacionada" optional defaultValue={editing?.related_work_id ?? ""} options={workOpts} />
            </div>
            <Checkbox name="featured" defaultChecked={editing?.is_featured}>Destacar na página inicial</Checkbox>
            <div className="row"><SubmitButton pendingLabel="Salvando…">{editing ? "Salvar alterações" : "Criar como rascunho"}</SubmitButton>{editing && <Link className="btn btn-quiet" href="/gestao/informacoes-locais">Cancelar</Link>}</div>
          </ActionForm>
        </Panel>

        {editing ? (
          <div className="stack">
            <Panel title="Fontes" description="Pelo menos uma fonte com link https é obrigatória para publicar.">
              <ul className="divider-list">
                {editing.local_topic_sources.map((s) => (
                  <li key={s.id} className="row-between">
                    <span className="stack-sm"><a className="link text-sm" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a><span className="text-xs muted">{s.publisher}</span></span>
                    <ActionForm action={removeTopicSourceAction}><input type="hidden" name="sourceId" value={s.id} /><SubmitButton size="sm" variant="quiet">Remover</SubmitButton></ActionForm>
                  </li>
                ))}
              </ul>
              <ActionForm action={addTopicSourceAction} resetOnSuccess>
                <input type="hidden" name="topicId" value={editing.id} />
                <TextField id="s-title" name="title" label="Título da fonte" maxLength={240} />
                <TextField id="s-pub" name="publisher" label="Responsável pela publicação" maxLength={120} hint="Ex.: Prefeitura Municipal, Câmara Municipal, veículo de imprensa" />
                <TextField id="s-url" name="url" type="url" label="Link (https)" />
                <div className="grid-2-even">
                  <SelectField id="s-kind" name="kind" label="Tipo" options={[{ value: "primary", label: "Fonte primária" }, { value: "press", label: "Imprensa" }, { value: "other", label: "Outra" }]} />
                  <TextField id="s-date" name="publishedOn" type="date" label="Data da publicação" optional />
                </div>
                <TextField id="s-acc" name="accessedOn" type="date" label="Data de acesso" defaultValue={today()} />
                <div><SubmitButton size="sm">Adicionar fonte</SubmitButton></div>
              </ActionForm>
            </Panel>
            <Panel title="Nova atualização" description="Acrescente fatos novos sem apagar o histórico.">
              <ActionForm action={addTopicUpdateAction} resetOnSuccess>
                <input type="hidden" name="topicId" value={editing.id} />
                <TextField id="u-date" name="occurredOn" type="date" label="Data" defaultValue={today()} />
                <TextField id="u-title" name="title" label="Título" maxLength={160} />
                <TextArea id="u-body" name="body" label="Texto" rows={3} maxLength={2000} />
                <TextField id="u-url" name="sourceUrl" type="url" label="Link da fonte" optional />
                <div><SubmitButton size="sm">Registrar atualização</SubmitButton></div>
              </ActionForm>
            </Panel>
          </div>
        ) : (
          <Panel title="Como publicar" tone="muted">
            <ol className="text-sm stack-sm" style={{ paddingLeft: "1.1em" }}>
              <li>Crie o assunto (ele nasce como rascunho).</li>
              <li>Clique em “Editar e fontes” e adicione os links das publicações originais.</li>
              <li>Publique. O banco recusa a publicação de assunto sem fonte.</li>
            </ol>
          </Panel>
        )}
      </div>

      <div className="grid-2-even">
        <Panel title="Pontos do mapa">
          <DataView result={places} empty="Nenhum ponto cadastrado.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((p) => (
                  <li key={p.id} className="row-between">
                    <span className="stack-sm"><strong className="text-sm">{p.name}</strong><span className="text-xs muted">{MAP_KIND_LABEL[p.kind]} · {Number(p.latitude).toFixed(5)}, {Number(p.longitude).toFixed(5)} · {p.coordinates_source}</span></span>
                    <ActionForm action={setMapPlaceStatusAction} className="row">
                      <input type="hidden" name="placeId" value={p.id} />
                      <input type="hidden" name="status" value={p.publication_status === "published" ? "draft" : "published"} />
                      <SubmitButton size="sm" variant="quiet">{p.publication_status === "published" ? "Despublicar" : "Publicar"}</SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            )}
          </DataView>
        </Panel>
        <Panel title="Novo ponto" description="Use coordenadas de fonte verificável (OpenStreetMap, documento oficial). Nunca a localização de uma pessoa.">
          <ActionForm action={createMapPlaceAction} resetOnSuccess>
            <TextField id="p-name" name="name" label="Nome" maxLength={160} />
            <SelectField id="p-kind" name="kind" label="Tipo" options={Object.entries(MAP_KIND_LABEL).map(([value, label]) => ({ value, label }))} />
            <TextArea id="p-desc" name="description" label="Descrição" optional rows={2} maxLength={600} />
            <div className="grid-2-even">
              <TextField id="p-lat" name="latitude" label="Latitude" inputMode="decimal" hint="Ex.: -23.8536" />
              <TextField id="p-lng" name="longitude" label="Longitude" inputMode="decimal" hint="Ex.: -46.9441" />
              <SelectField id="p-prec" name="precision" label="Precisão" options={[{ value: "approximate", label: "Aproximada" }, { value: "exact", label: "Exata" }]} />
              <TextField id="p-ver" name="verifiedOn" type="date" label="Verificado em" defaultValue={today()} />
            </div>
            <TextField id="p-src" name="coordinatesSource" label="Origem da coordenada" maxLength={200} hint="Ex.: OpenStreetMap way/178639399" />
            <TextField id="p-url" name="sourceUrl" type="url" label="Link da origem" optional />
            <Checkbox name="publish">Publicar agora</Checkbox>
            <div><SubmitButton size="sm">Cadastrar ponto</SubmitButton></div>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
