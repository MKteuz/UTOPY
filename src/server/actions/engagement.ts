"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/feedback/alert";
import { fieldErrors } from "@/features/auth/schemas";
import { httpsUrl, mapPlaceSchema, mealIdeaSchema, pollEditSchema, pollSchema, toIso, topicSchema, workDetailsSchema } from "@/features/engagement/schemas";
import type { Permission } from "@/domain/permissions";
import { rateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireCitizen, requireStaff } from "@/server/auth/guards";

/**
 * Ações da participação ampliada e do painel de conteúdo local.
 * Toda regra é reaplicada pelo banco (RLS, gatilhos e restrições): esta camada só valida
 * a entrada e dá mensagens claras. Nada aqui confia em botões escondidos na interface.
 */
const ok = (message: string): FormState => ({ status: "success", message });
const fail = (message: string, errors?: Record<string, string>): FormState => ({ status: "error", message, fieldErrors: errors });
const uuid = z.uuid();
const txt = (min: number, max: number, label = "Campo") =>
  z.string().trim().min(min, { error: `${label}: use pelo menos ${min} caracteres.` }).max(max, { error: `${label}: no máximo ${max} caracteres.` });
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const parse = <T extends z.ZodType>(schema: T, fd: FormData) => schema.safeParse(Object.fromEntries(fd));

function dbMsg(e: { code?: string; message?: string } | null, fallback: string) {
  if (!e) return fallback;
  console.error("[utopy:engagement]", e.code, e.message);
  if (e.code === "42501") return e.message && !e.message.startsWith("new row") && e.message !== "sem permissão" ? cap(e.message) : "Você não tem permissão para esta operação.";
  if (e.code === "23505") return "Este registro já existe.";
  if (e.code === "23514") return "Os dados não atendem às regras do registro.";
  if (e.code === "P0001" && e.message) return cap(e.message);
  return fallback;
}
const cap = (m: string) => m.charAt(0).toUpperCase() + m.slice(1) + (m.endsWith(".") ? "" : ".");

async function citizenCtx(path: string) {
  const guard = await requireCitizen(path);
  if (!guard.ok) return null;
  const db = await createSupabaseServerClient();
  return db ? { db, viewer: guard.viewer } : null;
}
async function staffCtx(permission: Permission, path: string) {
  const guard = await requireStaff(path, permission);
  if (!guard.ok) return null;
  const db = await createSupabaseServerClient();
  return db ? { db, viewer: guard.viewer } : null;
}

// ═══ Alimentação escolar (cidadão) ═══════════════════════════════════════

export async function suggestMealIdeaAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(mealIdeaSchema, fd);
  if (!r.success) return fail("Revise a sugestão.", fieldErrors(r.error));
  const ctx = await citizenCtx("/educacao#alimentacao");
  if (!ctx) return fail("Sua conta não pode enviar sugestões agora.");
  if (!rateLimit(`meal:${ctx.viewer.userId}`, 5, 3600_000).ok) return fail("Limite de sugestões por hora atingido.");
  const { error } = await ctx.db.from("meal_ideas").insert({ title: r.data.title, description: r.data.description, origin: "community", author_id: ctx.viewer.userId });
  if (error) return fail(dbMsg(error, "Não foi possível enviar a sugestão."));
  revalidatePath("/cidadao/historico");
  return ok("Sugestão enviada. Ela aparece para a comunidade depois da moderação.");
}

export async function toggleMealSupportAction(fd: FormData) {
  const id = uuid.parse(fd.get("ideaId"));
  const supported = fd.get("supported") === "true";
  const ctx = await citizenCtx("/educacao#alimentacao");
  if (!ctx) return;
  if (supported) await ctx.db.from("meal_idea_supports").delete().eq("idea_id", id).eq("citizen_id", ctx.viewer.userId);
  else await ctx.db.from("meal_idea_supports").insert({ idea_id: id, citizen_id: ctx.viewer.userId });
  revalidatePath("/educacao");
}

// ═══ Painel: enquetes ═════════════════════════════════════════════════


export async function createPollAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(pollSchema, fd);
  if (!r.success) return fail("Revise a enquete.", fieldErrors(r.error));
  const ctx = await staffCtx("polls.manage", "/gestao/enquetes");
  if (!ctx) return fail("Sem permissão.");
  const d = r.data;
  const { data: poll, error } = await ctx.db.from("polls").insert({
    title: d.title, description: d.description, context: d.context, category: d.category,
    opens_at: toIso(d.opensAt), closes_at: toIso(d.closesAt), status: "draft",
    results_public: !!d.resultsPublic, is_featured: !!d.featured, created_by: ctx.viewer.userId,
  }).select("id").single();
  if (error || !poll) return fail(dbMsg(error, "Não foi possível criar a enquete."));
  const { error: optError } = await ctx.db.from("poll_options").insert(d.options.map((label, position) => ({ poll_id: poll.id, label, position })));
  if (optError) {
    await ctx.db.from("polls").delete().eq("id", poll.id);
    return fail(dbMsg(optError, "Não foi possível gravar as alternativas."));
  }
  if (d.publish) await ctx.db.from("polls").update({ status: "published", approved_by: ctx.viewer.userId }).eq("id", poll.id);
  revalidatePath("/gestao/enquetes");
  revalidatePath("/enquetes");
  return ok(d.publish ? "Enquete criada e publicada." : "Enquete criada como rascunho.");
}


export async function updatePollAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(pollEditSchema, fd);
  if (!r.success) return fail("Revise a enquete.", fieldErrors(r.error));
  const ctx = await staffCtx("polls.manage", "/gestao/enquetes");
  if (!ctx) return fail("Sem permissão.");
  const d = r.data;
  const { error } = await ctx.db.from("polls").update({
    title: d.title, description: d.description, context: d.context, category: d.category, opens_at: toIso(d.opensAt), closes_at: toIso(d.closesAt),
    is_featured: !!d.featured, results_public: !!d.resultsPublic,
  }).eq("id", d.pollId);
  if (error) return fail(dbMsg(error, "Não foi possível salvar."));
  revalidatePath(`/gestao/enquetes/${d.pollId}`);
  revalidatePath("/enquetes");
  return ok("Enquete atualizada.");
}

/** Publicar, voltar a rascunho, arquivar ou encerrar agora. */
export async function setPollStatusAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ pollId: uuid, op: z.enum(["publish", "draft", "archive", "close_now"]) }), fd);
  if (!r.success) return fail("Operação inválida.");
  const ctx = await staffCtx("polls.manage", "/gestao/enquetes");
  if (!ctx) return fail("Sem permissão.");
  const { pollId, op } = r.data;
  const patch =
    op === "publish" ? { status: "published", approved_by: ctx.viewer.userId }
    : op === "draft" ? { status: "draft" }
    : op === "archive" ? { status: "archived" }
    : { closes_at: new Date().toISOString() };
  if (op === "close_now") {
    const { data: cur } = await ctx.db.from("polls").select("opens_at").eq("id", pollId).maybeSingle();
    if (cur?.opens_at && new Date(cur.opens_at) > new Date()) return fail("A enquete ainda não abriu; arquive-a em vez de encerrar.");
  }
  const { error } = await ctx.db.from("polls").update(patch).eq("id", pollId);
  if (error) return fail(dbMsg(error, "Não foi possível alterar a enquete."));
  revalidatePath(`/gestao/enquetes/${pollId}`);
  revalidatePath("/gestao/enquetes");
  revalidatePath("/enquetes");
  revalidatePath("/");
  return ok({ publish: "Enquete publicada.", draft: "Enquete voltou para rascunho.", archive: "Enquete arquivada.", close_now: "Enquete encerrada." }[op]);
}

export async function addPollOptionAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ pollId: uuid, label: txt(1, 120, "Alternativa") }), fd);
  if (!r.success) return fail("Informe a alternativa.", fieldErrors(r.error));
  const ctx = await staffCtx("polls.manage", "/gestao/enquetes");
  if (!ctx) return fail("Sem permissão.");
  const { count } = await ctx.db.from("poll_options").select("id", { count: "exact", head: true }).eq("poll_id", r.data.pollId);
  const { error } = await ctx.db.from("poll_options").insert({ poll_id: r.data.pollId, label: r.data.label, position: count ?? 0 });
  if (error) return fail(dbMsg(error, "Não foi possível adicionar."));
  revalidatePath(`/gestao/enquetes/${r.data.pollId}`);
  return ok("Alternativa adicionada.");
}

export async function updatePollOptionAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ pollId: uuid, optionId: uuid, label: txt(1, 120, "Alternativa"), remove: z.literal("true").optional() }), fd);
  if (!r.success) return fail("Revise a alternativa.", fieldErrors(r.error));
  const ctx = await staffCtx("polls.manage", "/gestao/enquetes");
  if (!ctx) return fail("Sem permissão.");
  const q = r.data.remove
    ? ctx.db.from("poll_options").delete().eq("id", r.data.optionId).eq("poll_id", r.data.pollId)
    : ctx.db.from("poll_options").update({ label: r.data.label }).eq("id", r.data.optionId).eq("poll_id", r.data.pollId);
  const { error } = await q;
  if (error) return fail(dbMsg(error, "Não foi possível alterar a alternativa."));
  revalidatePath(`/gestao/enquetes/${r.data.pollId}`);
  return ok(r.data.remove ? "Alternativa removida." : "Alternativa atualizada.");
}

// ═══ Painel: informação local ═════════════════════════════════════════

export async function saveTopicAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(topicSchema, fd);
  if (!r.success) return fail("Revise o assunto.", fieldErrors(r.error));
  const ctx = await staffCtx("notices.approve", "/gestao/informacoes-locais");
  if (!ctx) return fail("Sem permissão.");
  const d = r.data;
  const row = {
    slug: d.slug, title: d.title, summary: d.summary, body: d.body, classification: d.classification, category: d.category,
    location_text: d.locationText, published_on: d.publishedOn, verified_on: d.verifiedOn, is_featured: !!d.featured,
    related_poll_id: d.relatedPollId, related_work_id: d.relatedWorkId,
  };
  const { error } = d.topicId
    ? await ctx.db.from("local_topics").update(row).eq("id", d.topicId)
    : await ctx.db.from("local_topics").insert({ ...row, created_by: ctx.viewer.userId });
  if (error) return fail(dbMsg(error, "Não foi possível salvar o assunto."));
  revalidatePath("/gestao/informacoes-locais");
  revalidatePath("/acontecendo");
  revalidatePath(`/acontecendo/${d.slug}`);
  revalidatePath("/");
  return ok(d.topicId ? "Assunto atualizado." : "Assunto criado como rascunho. Adicione ao menos uma fonte para publicar.");
}

export async function setTopicStatusAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ topicId: uuid, status: z.enum(["draft", "published", "archived"]) }), fd);
  if (!r.success) return fail("Operação inválida.");
  const ctx = await staffCtx("notices.approve", "/gestao/informacoes-locais");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("local_topics").update({ publication_status: r.data.status }).eq("id", r.data.topicId);
  if (error) return fail(dbMsg(error, "Não foi possível alterar a publicação."));
  revalidatePath("/gestao/informacoes-locais");
  revalidatePath("/acontecendo");
  revalidatePath("/");
  return ok(r.data.status === "published" ? "Assunto publicado." : "Publicação atualizada.");
}

export async function addTopicSourceAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({
    topicId: uuid, title: txt(3, 240, "Título da fonte"), publisher: txt(2, 120, "Responsável"), url: httpsUrl,
    kind: z.enum(["primary", "press", "other"]), publishedOn: z.union([z.iso.date(), z.literal("")]).optional().transform((v) => v || null),
    accessedOn: z.iso.date({ error: "Informe a data de acesso." }),
  }), fd);
  if (!r.success) return fail("Revise a fonte.", fieldErrors(r.error));
  const ctx = await staffCtx("notices.approve", "/gestao/informacoes-locais");
  if (!ctx) return fail("Sem permissão.");
  const d = r.data;
  const { error } = await ctx.db.from("local_topic_sources").insert({
    topic_id: d.topicId, title: d.title, publisher: d.publisher, url: d.url, kind: d.kind, published_on: d.publishedOn, accessed_on: d.accessedOn,
  });
  if (error) return fail(dbMsg(error, "Não foi possível adicionar a fonte."));
  revalidatePath("/gestao/informacoes-locais");
  revalidatePath("/acontecendo");
  return ok("Fonte adicionada.");
}

export async function removeTopicSourceAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ sourceId: uuid }), fd);
  if (!r.success) return fail("Operação inválida.");
  const ctx = await staffCtx("notices.approve", "/gestao/informacoes-locais");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("local_topic_sources").delete().eq("id", r.data.sourceId);
  if (error) return fail(dbMsg(error, "Não foi possível remover."));
  revalidatePath("/gestao/informacoes-locais");
  return ok("Fonte removida.");
}

export async function addTopicUpdateAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({
    topicId: uuid, occurredOn: z.iso.date({ error: "Informe a data." }), title: txt(3, 160, "Título"), body: txt(10, 2000, "Texto"),
    sourceUrl: z.union([httpsUrl, z.literal("")]).optional().transform((v) => v || null),
  }), fd);
  if (!r.success) return fail("Revise a atualização.", fieldErrors(r.error));
  const ctx = await staffCtx("notices.approve", "/gestao/informacoes-locais");
  if (!ctx) return fail("Sem permissão.");
  const d = r.data;
  const { error } = await ctx.db.from("local_topic_updates").insert({
    topic_id: d.topicId, occurred_on: d.occurredOn, title: d.title, body: d.body, source_url: d.sourceUrl, created_by: ctx.viewer.userId,
  });
  if (error) return fail(dbMsg(error, "Não foi possível registrar."));
  revalidatePath("/gestao/informacoes-locais");
  revalidatePath("/acontecendo");
  return ok("Atualização registrada.");
}

// ═══ Painel: mapa ═════════════════════════════════════════════════════

export async function createMapPlaceAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(mapPlaceSchema, fd);
  if (!r.success) return fail("Revise o ponto.", fieldErrors(r.error));
  const ctx = await staffCtx("notices.approve", "/gestao/informacoes-locais");
  if (!ctx) return fail("Sem permissão.");
  const d = r.data;
  const { error } = await ctx.db.from("map_places").insert({
    name: d.name, kind: d.kind, description: d.description, latitude: d.latitude, longitude: d.longitude, location_precision: d.precision,
    coordinates_source: d.coordinatesSource, source_url: d.sourceUrl, verified_on: d.verifiedOn,
    publication_status: d.publish ? "published" : "draft", created_by: ctx.viewer.userId,
  });
  if (error) return fail(dbMsg(error, "Não foi possível cadastrar o ponto."));
  revalidatePath("/gestao/informacoes-locais");
  revalidatePath("/mapa");
  return ok("Ponto cadastrado.");
}

export async function setMapPlaceStatusAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ placeId: uuid, status: z.enum(["draft", "published", "archived"]) }), fd);
  if (!r.success) return fail("Operação inválida.");
  const ctx = await staffCtx("notices.approve", "/gestao/informacoes-locais");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("map_places").update({ publication_status: r.data.status }).eq("id", r.data.placeId);
  if (error) return fail(dbMsg(error, "Não foi possível alterar."));
  revalidatePath("/gestao/informacoes-locais");
  revalidatePath("/mapa");
  return ok("Ponto atualizado.");
}

// ═══ Painel: moderação de ideias de alimentação ═══════════════════════
export async function moderateMealIdeaAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ ideaId: uuid, status: z.enum(["published", "hidden", "pending"]), note: optText(300) }), fd);
  if (!r.success) return fail("Operação inválida.");
  const ctx = await staffCtx("participation.moderate", "/gestao/participacao");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("meal_ideas").update({ status: r.data.status, moderation_note: r.data.note }).eq("id", r.data.ideaId);
  if (error) return fail(dbMsg(error, "Não foi possível moderar."));
  revalidatePath("/gestao/participacao");
  revalidatePath("/educacao");
  return ok(r.data.status === "published" ? "Ideia aprovada e publicada." : r.data.status === "hidden" ? "Ideia rejeitada (oculta)." : "Ideia voltou para análise.");
}

// ═══ Painel: valores e documentos de obras ════════════════════════════


export async function updateWorkDetailsAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(workDetailsSchema, fd);
  if (!r.success) return fail("Revise os dados da obra.", fieldErrors(r.error));
  const ctx = await staffCtx("works.manage", "/gestao/obras");
  if (!ctx) return fail("Sem permissão.");
  const d = r.data;
  const { error } = await ctx.db.from("works").update({
    status: d.status, category: d.category, reference_value: d.referenceValue, contracted_value: d.contractedValue, value_source: d.valueSource,
    process_reference: d.processReference, info_date: d.infoDate, status_note: d.statusNote,
  }).eq("id", d.workId);
  if (error) return fail(dbMsg(error, "Não foi possível salvar."));
  revalidatePath("/gestao/obras");
  revalidatePath("/obras");
  revalidatePath(`/obras/${d.workId}`);
  return ok("Dados da obra atualizados.");
}

export async function addWorkLinkAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ workId: uuid, title: txt(3, 200, "Título"), url: httpsUrl, kind: z.enum(["official_source", "document", "photo"]), photoAuthorized: z.literal("true").optional() }), fd);
  if (!r.success) return fail("Revise o link.", fieldErrors(r.error));
  if (r.data.kind === "photo" && !r.data.photoAuthorized) return fail("Foto só pode ser publicada com autorização registrada.", { photoAuthorized: "Confirme a autorização de uso da foto." });
  const ctx = await staffCtx("works.manage", "/gestao/obras");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("work_links").insert({ work_id: r.data.workId, title: r.data.title, url: r.data.url, kind: r.data.kind, photo_authorized: !!r.data.photoAuthorized });
  if (error) return fail(dbMsg(error, "Não foi possível adicionar."));
  revalidatePath("/gestao/obras");
  revalidatePath(`/obras/${r.data.workId}`);
  return ok("Link adicionado.");
}
