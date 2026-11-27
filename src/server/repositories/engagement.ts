import "server-only";
import { cache } from "react";
import type { DataState } from "@/domain/status";
import { proposalRelevance } from "@/domain/themes";
import { runList, runOne } from "./query";
import type { ProposalRow } from "./public-content";

export type PollOption = { id: string; label: string; position: number; votes: number | null };
export type PollRow = {
  id: string; title: string; description: string | null; context: string | null; category: string;
  opens_at: string | null; closes_at: string | null; results_public: boolean; is_featured: boolean; created_at: string;
  options: PollOption[]; participants: number | null;
};
type RawPoll = Omit<PollRow, "options" | "participants"> & { poll_options: { id: string; label: string; position: number }[] };

const POLL_COLUMNS = "id, title, description, context, category, opens_at, closes_at, results_public, is_featured, created_at, poll_options(id, label, position)";

/** Resultados agregados (votos reais) de todas as enquetes com resultado público. */
const pollResults = cache(async () => {
  const res = await runList<{ poll_id: string; option_id: string; votes: number }>((db) => db.rpc("poll_results_overview"));
  return new Map(res.state === "ok" ? res.data.map((r) => [r.option_id, Number(r.votes)]) : []);
});

async function withResults(rows: RawPoll[]): Promise<PollRow[]> {
  const results = await pollResults();
  return rows.map((p) => {
    const options = [...p.poll_options].sort((a, b) => a.position - b.position)
      .map((o) => ({ ...o, votes: p.results_public ? results.get(o.id) ?? 0 : null }));
    const participants = p.results_public ? options.reduce((a, o) => a + (o.votes ?? 0), 0) : null;
    const rest = { ...p } as Partial<RawPoll>;
    delete rest.poll_options;
    return { ...(rest as Omit<RawPoll, "poll_options">), options, participants };
  });
}

export async function listPolls(opts: { category?: string; phase?: "open" | "closed" } = {}): Promise<DataState<PollRow[]>> {
  const now = new Date().toISOString();
  const res = await runList<RawPoll>((db) => {
    let q = db.from("polls").select(POLL_COLUMNS).eq("status", "published");
    if (opts.category) q = q.eq("category", opts.category);
    if (opts.phase === "open") q = q.or(`closes_at.is.null,closes_at.gt.${now}`);
    if (opts.phase === "closed") q = q.lte("closes_at", now);
    return q.order("is_featured", { ascending: false }).order("created_at", { ascending: false }).limit(60);
  });
  return res.state === "ok" ? { state: "ok", data: await withResults(res.data) } : res;
}

export async function getPoll(id: string): Promise<DataState<PollRow>> {
  const res = await runOne<RawPoll>((db) => db.from("polls").select(POLL_COLUMNS).eq("id", id).eq("status", "published").maybeSingle());
  if (res.state !== "ok") return res;
  const [poll] = await withResults([res.data]);
  return { state: "ok", data: poll! };
}

/** Voto do usuário em cada enquete (o RLS só devolve os votos da própria conta). */
export const listMyVotes = (userId: string) =>
  runList<{ poll_id: string; option_id: string; created_at: string }>((db) =>
    db.from("poll_votes").select("poll_id, option_id, created_at").eq("citizen_id", userId));

// ── Informação local ──
export type LocalTopicRow = {
  id: string; slug: string; title: string; summary: string; classification: string; category: string; location_text: string | null;
  published_on: string; verified_on: string; is_featured: boolean; related_poll_id: string | null; related_work_id: string | null;
  local_topic_sources: { title: string; publisher: string; url: string }[];
};
export type LocalTopicDetail = LocalTopicRow & {
  body: string; updated_at: string;
  local_topic_sources: { id: string; title: string; publisher: string; url: string; kind: string; published_on: string | null; accessed_on: string; position: number }[];
  local_topic_updates: { id: string; occurred_on: string; title: string; body: string; source_url: string | null }[];
};

export const listLocalTopics = (opts: { category?: string; classification?: string; featured?: boolean; limit?: number } = {}) =>
  runList<LocalTopicRow>((db) => {
    let q = db.from("local_topics")
      .select("id, slug, title, summary, classification, category, location_text, published_on, verified_on, is_featured, related_poll_id, related_work_id, local_topic_sources(title, publisher, url)")
      .eq("publication_status", "published");
    if (opts.category) q = q.eq("category", opts.category);
    if (opts.classification) q = q.eq("classification", opts.classification);
    if (opts.featured) q = q.eq("is_featured", true);
    return q.order("published_on", { ascending: false }).limit(opts.limit ?? 50);
  });

export const getLocalTopic = (slug: string) =>
  runOne<LocalTopicDetail>((db) => db.from("local_topics")
    .select("id, slug, title, summary, body, classification, category, location_text, published_on, verified_on, is_featured, related_poll_id, related_work_id, updated_at, local_topic_sources(id, title, publisher, url, kind, published_on, accessed_on, position), local_topic_updates(id, occurred_on, title, body, source_url)")
    .eq("slug", slug).eq("publication_status", "published").maybeSingle());

// ── Indicadores ──
export type ParticipationStats = { poll_votes: number; poll_participants: number; open_polls: number; proposals: number; supports: number; comments: number; meal_ideas: number; meal_supports: number };
export async function getParticipationStats(): Promise<DataState<ParticipationStats>> {
  const res = await runList<Record<keyof ParticipationStats, number | string>>((db) => db.rpc("participation_stats"));
  if (res.state !== "ok") return res.state === "empty" ? { state: "error", message: "Indicadores indisponíveis." } : res;
  const r = res.data[0]!;
  return { state: "ok", data: Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Number(v)])) as ParticipationStats };
}

// ── Mapa ──
export type MapPlaceRow = {
  id: string; name: string; kind: string; description: string | null; latitude: number; longitude: number; location_precision: string;
  coordinates_source: string; source_url: string | null; work_id: string | null; verified_on: string;
  local_topics: { slug: string; title: string } | null;
};
export const listMapPlaces = () =>
  runList<MapPlaceRow>((db) => db.from("map_places")
    .select("id, name, kind, description, latitude, longitude, location_precision, coordinates_source, source_url, work_id, verified_on, local_topics(slug, title)")
    .eq("publication_status", "published").order("kind").order("name").overrideTypes<MapPlaceRow[], { merge: false }>());

// ── Alimentação escolar ──
export type MealIdeaRow = { id: string; title: string; description: string; origin: "platform" | "community"; support_count: number; created_at: string; author_name: string | null };
export const listMealIdeas = () =>
  runList<MealIdeaRow>((db) => db.from("public_meal_ideas").select("*").order("support_count", { ascending: false }).order("created_at"));
export const listMyMealSupports = (userId: string) =>
  runList<{ idea_id: string }>((db) => db.from("meal_idea_supports").select("idea_id").eq("citizen_id", userId));

// ── Propostas ──
/** Destaques por participação real (apoios e comentários), nunca por curadoria escondida. */
export async function listFeaturedProposals(limit = 3): Promise<DataState<ProposalRow[]>> {
  const res = await runList<ProposalRow>((db) => db.from("public_proposals").select("*")
    .in("status", ["published", "under_review", "answered", "linked_to_work"])
    .or("support_count.gt.0,comment_count.gt.0")
    .order("support_count", { ascending: false }).order("comment_count", { ascending: false }).limit(30));
  if (res.state !== "ok") return res;
  const sorted = [...res.data].sort((a, b) => proposalRelevance(b) - proposalRelevance(a) || b.created_at.localeCompare(a.created_at));
  return { state: "ok", data: sorted.slice(0, limit) };
}
export const listRecentProposals = (limit = 4) =>
  runList<ProposalRow>((db) => db.from("public_proposals").select("*").in("status", ["published", "under_review", "answered", "linked_to_work"]).order("created_at", { ascending: false }).limit(limit));
export const listMyProposalSupports = (userId: string) =>
  runList<{ proposal_id: string }>((db) => db.from("proposal_supports").select("proposal_id").eq("citizen_id", userId));

// ── Histórico de participação do próprio usuário ──
export async function getMyParticipation(userId: string) {
  const [votes, supports, comments, proposals, mealIdeas, mealSupports] = await Promise.all([
    runList<{ poll_id: string; created_at: string; polls: { title: string } | null; poll_options: { label: string } | null }>((db) =>
      db.from("poll_votes").select("poll_id, created_at, polls(title), poll_options(label)").eq("citizen_id", userId).order("created_at", { ascending: false })
        .overrideTypes<{ poll_id: string; created_at: string; polls: { title: string } | null; poll_options: { label: string } | null }[], { merge: false }>()),
    runList<{ proposal_id: string; created_at: string; proposals: { title: string } | null }>((db) =>
      db.from("proposal_supports").select("proposal_id, created_at, proposals(title)").eq("citizen_id", userId).order("created_at", { ascending: false })
        .overrideTypes<{ proposal_id: string; created_at: string; proposals: { title: string } | null }[], { merge: false }>()),
    runList<{ id: string; proposal_id: string; body: string; created_at: string; is_hidden: boolean; proposals: { title: string } | null }>((db) =>
      db.from("proposal_comments").select("id, proposal_id, body, created_at, is_hidden, proposals(title)").eq("author_id", userId).is("deleted_at", null).order("created_at", { ascending: false }).limit(50)
        .overrideTypes<{ id: string; proposal_id: string; body: string; created_at: string; is_hidden: boolean; proposals: { title: string } | null }[], { merge: false }>()),
    runList<{ id: string; title: string; status: string; support_count: number; comment_count: number; created_at: string }>((db) =>
      db.from("proposals").select("id, title, status, support_count, comment_count, created_at").eq("author_id", userId).is("deleted_at", null).order("created_at", { ascending: false })),
    runList<{ id: string; title: string; status: string; support_count: number; created_at: string }>((db) =>
      db.from("meal_ideas").select("id, title, status, support_count, created_at").eq("author_id", userId).order("created_at", { ascending: false })),
    runList<{ idea_id: string; created_at: string; meal_ideas: { title: string } | null }>((db) =>
      db.from("meal_idea_supports").select("idea_id, created_at, meal_ideas(title)").eq("citizen_id", userId).order("created_at", { ascending: false })
        .overrideTypes<{ idea_id: string; created_at: string; meal_ideas: { title: string } | null }[], { merge: false }>()),
  ]);
  return { votes, supports, comments, proposals, mealIdeas, mealSupports };
}
