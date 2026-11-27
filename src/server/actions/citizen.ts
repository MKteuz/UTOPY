"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/feedback/alert";
import { fieldErrors } from "@/features/auth/schemas";
import {
  cancelSchema, commentSchema, complementSchema, informationRequestSchema, newRequestSchema, ombudsmanSchema,
  profileSchema, proposalSchema, reportSchema,
} from "@/features/citizen/schemas";
import { ATTACHMENT_RULES, checkFile, sanitizeFileName } from "@/lib/security/files";
import { rateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireCitizen } from "@/server/auth/guards";

const fail = (message: string, errors?: Record<string, string>): FormState => ({ status: "error", message, fieldErrors: errors });

/** Toda ação do cidadão: sessão verificada no servidor + conta ativa. O banco reaplica tudo via RLS. */
async function context(path: string) {
  const guard = await requireCitizen(path);
  if (!guard.ok) return null;
  const db = await createSupabaseServerClient();
  return db ? { db, viewer: guard.viewer } : null;
}

function dbError(e: { code?: string; message?: string } | null, fallback: string) {
  if (!e) return fallback;
  console.error("[utopy:action]", e.code, e.message);
  if (e.code === "42501") return "Você não tem permissão para esta operação.";
  if (e.code === "23505") return "Este registro já existe.";
  if (e.code === "P0001" && e.message?.includes("limite")) return "Limite de envios atingido. Tente novamente mais tarde.";
  return fallback;
}

function limit(userId: string, action: string, max: number) {
  return rateLimit(`${action}:${userId}`, max, 60 * 60 * 1000).ok;
}

// ── Solicitações ─────────────────────────────────────────────────────
export async function createRequestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await context("/cidadao/protocolos/novo");
  if (!ctx) return fail("Sua conta não pode registrar solicitações agora.");
  const raw = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string" && v !== ""));
  const parsed = newRequestSchema.safeParse(raw);
  if (!parsed.success) return fail("Revise os campos destacados.", fieldErrors(parsed.error));
  if (!limit(ctx.viewer.userId, "request", 20)) return fail("Limite de registros por hora atingido. Tente mais tarde.");

  const files = formData.getAll("attachments").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > ATTACHMENT_RULES.maxFiles) return fail(`Envie no máximo ${ATTACHMENT_RULES.maxFiles} arquivos.`, { attachments: "Arquivos demais." });
  const checks = await Promise.all(files.map(checkFile));
  const bad = checks.find((c) => !c.ok);
  if (bad && !bad.ok) return fail(bad.error, { attachments: bad.error });

  const d = parsed.data;
  const { data: created, error } = await ctx.db.from("service_requests").insert({
    kind: d.kind, category_id: d.categoryId, citizen_id: ctx.viewer.userId, school_id: d.schoolId || null,
    title: d.title, description: d.description, location_precision: d.locationPrecision,
    location_text: d.locationPrecision === "none" ? null : d.locationText ?? null,
    latitude: d.locationPrecision === "none" ? null : d.latitude ?? null,
    longitude: d.locationPrecision === "none" ? null : d.longitude ?? null,
    public_visibility: d.kind === "urban_report" && d.publicVisibility === "true",
  }).select("id").single();
  if (error || !created) return fail(dbError(error, "Não foi possível registrar. Nada foi enviado."));

  // Anexos: caminho gerado pelo servidor (<request_id>/<uuid>.<ext>), bucket privado.
  for (let i = 0; i < files.length; i++) {
    const file = files[i]!;
    const check = checks[i]!;
    if (!check.ok) continue;
    const path = `${created.id}/${randomUUID()}.${check.ext}`;
    const up = await ctx.db.storage.from("request-attachments").upload(path, file, { contentType: check.mime, upsert: false });
    if (up.error) { console.error("[utopy:upload]", up.error.message); continue; }
    await ctx.db.from("service_request_attachments").insert({
      request_id: created.id, uploaded_by: ctx.viewer.userId, storage_path: path,
      original_name: sanitizeFileName(file.name), mime_type: check.mime, size_bytes: file.size,
    });
  }

  if (d.intent === "submit") {
    const { error: subErr } = await ctx.db.rpc("submit_service_request", { p_request: created.id });
    if (subErr) {
      revalidatePath("/cidadao/protocolos");
      redirect(`/cidadao/protocolos/${created.id}?aviso=rascunho`);
    }
  }
  revalidatePath("/cidadao");
  redirect(`/cidadao/protocolos/${created.id}?${d.intent === "submit" ? "enviado=1" : "aviso=rascunho"}`);
}

export async function submitDraftAction(formData: FormData) {
  const id = z.uuid().parse(formData.get("requestId"));
  const ctx = await context(`/cidadao/protocolos/${id}`);
  if (!ctx) return;
  const { error } = await ctx.db.rpc("submit_service_request", { p_request: id });
  redirect(`/cidadao/protocolos/${id}?${error ? "erro=envio" : "enviado=1"}`);
}

export async function deleteDraftAction(formData: FormData) {
  const id = z.uuid().parse(formData.get("requestId"));
  const ctx = await context("/cidadao/protocolos");
  if (!ctx) return;
  await ctx.db.from("service_requests").delete().eq("id", id).eq("status", "draft");
  revalidatePath("/cidadao/protocolos");
  redirect("/cidadao/protocolos?aviso=rascunho-excluido");
}

export async function addComplementAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = complementSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Revise a mensagem.", fieldErrors(parsed.error));
  const ctx = await context(`/cidadao/protocolos/${parsed.data.requestId}`);
  if (!ctx) return fail("Sua conta não pode enviar complementos agora.");
  const { data: req } = await ctx.db.from("service_requests").select("status").eq("id", parsed.data.requestId).maybeSingle();
  const { error } = await ctx.db.from("service_request_messages").insert({
    request_id: parsed.data.requestId, author_id: ctx.viewer.userId, author_role: "citizen", body: parsed.data.body,
  });
  if (error) return fail(dbError(error, "Não foi possível enviar a mensagem."));
  if (req?.status === "waiting_citizen") await ctx.db.rpc("transition_service_request", { p_request: parsed.data.requestId, p_to: "in_progress", p_reason: "Complemento enviado pelo cidadão" });
  revalidatePath(`/cidadao/protocolos/${parsed.data.requestId}`);
  return { status: "success", message: "Mensagem registrada no histórico do protocolo." };
}

export async function cancelRequestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = cancelSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Informe o motivo do cancelamento.", fieldErrors(parsed.error));
  const ctx = await context(`/cidadao/protocolos/${parsed.data.requestId}`);
  if (!ctx) return fail("Operação indisponível.");
  const { error } = await ctx.db.rpc("transition_service_request", { p_request: parsed.data.requestId, p_to: "cancelled", p_reason: parsed.data.reason });
  if (error) return fail(dbError(error, "Esta solicitação não pode mais ser cancelada."));
  revalidatePath(`/cidadao/protocolos/${parsed.data.requestId}`);
  return { status: "success", message: "Solicitação cancelada." };
}

// ── LAI e ouvidoria ──────────────────────────────────────────────────
export async function createInformationRequestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = informationRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Revise os campos destacados.", fieldErrors(parsed.error));
  const ctx = await context("/cidadao/acesso-informacao");
  if (!ctx) return fail("Sua conta não pode registrar pedidos agora.");
  if (!limit(ctx.viewer.userId, "lai", 10)) return fail("Limite de pedidos por hora atingido.");
  const { data, error } = await ctx.db.rpc("create_information_request", { p_subject: parsed.data.subject, p_description: parsed.data.description, p_format: parsed.data.format });
  if (error) return fail(dbError(error, "Não foi possível registrar o pedido."));
  const row = (data as { protocol_number: string }[] | null)?.[0];
  revalidatePath("/cidadao/acesso-informacao");
  return { status: "success", message: `Pedido registrado no Utopy com o número ${row?.protocol_number ?? ""}.` };
}

export async function createOmbudsmanAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = ombudsmanSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Revise os campos destacados.", fieldErrors(parsed.error));
  const ctx = await context("/cidadao/ouvidoria");
  if (!ctx) return fail("Sua conta não pode registrar manifestações agora.");
  if (!limit(ctx.viewer.userId, "ouv", 10)) return fail("Limite de manifestações por hora atingido.");
  const { data, error } = await ctx.db.rpc("create_ombudsman_report", { p_kind: parsed.data.kind, p_subject: parsed.data.subject, p_description: parsed.data.description });
  if (error) return fail(dbError(error, "Não foi possível registrar a manifestação."));
  const row = (data as { protocol_number: string }[] | null)?.[0];
  revalidatePath("/cidadao/ouvidoria");
  return { status: "success", message: `Manifestação registrada no Utopy com o número ${row?.protocol_number ?? ""}.` };
}

// ── Agendamento ──────────────────────────────────────────────────────
export async function bookAppointmentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const slot = z.uuid().safeParse(formData.get("slotId"));
  if (!slot.success) return fail("Escolha um horário.");
  const ctx = await context("/cidadao/agendamentos");
  if (!ctx) return fail("Sua conta não pode agendar agora.");
  const { error } = await ctx.db.rpc("book_appointment", { p_slot: slot.data });
  if (error) return fail(error.message.includes("esgotado") || error.message.includes("indisponível") ? "Este horário acabou de ser ocupado. Escolha outro." : dbError(error, "Não foi possível agendar."));
  revalidatePath("/cidadao/agendamentos");
  return { status: "success", message: "Agendamento confirmado." };
}

export async function cancelAppointmentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = z.uuid().safeParse(formData.get("appointmentId"));
  if (!id.success) return fail("Agendamento inválido.");
  const ctx = await context("/cidadao/agendamentos");
  if (!ctx) return fail("Operação indisponível.");
  const { error } = await ctx.db.rpc("cancel_appointment", { p_appointment: id.data, p_reason: String(formData.get("reason") ?? "") || null });
  if (error) return fail(error.message.includes("prazo") ? "O prazo de cancelamento deste serviço já terminou." : dbError(error, "Não foi possível cancelar."));
  revalidatePath("/cidadao/agendamentos");
  return { status: "success", message: "Agendamento cancelado." };
}

// ── Participação ─────────────────────────────────────────────────────
export async function createProposalAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = proposalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ...fail("Revise os campos destacados.", fieldErrors(parsed.error)), data: Object.fromEntries([...formData.entries()].map(([k, v]) => [k, String(v)])) };
  const ctx = await context("/cidadao/participacao");
  if (!ctx) return fail("Sua conta não pode publicar agora.");
  if (!limit(ctx.viewer.userId, "proposal", 5)) return fail("Limite de publicações por hora atingido.");
  const d = parsed.data;
  const { error } = await ctx.db.from("proposals").insert({
    author_id: ctx.viewer.userId, topic_id: d.topicId, title: d.title, problem: d.problem, proposal: d.proposal,
    beneficiaries: d.beneficiaries || null, neighborhood: d.neighborhood || null,
  });
  if (error) return fail(dbError(error, "Não foi possível publicar."));
  revalidatePath("/cidadao/participacao");
  revalidatePath("/participacao");
  revalidatePath("/");
  return { status: "success", message: "Proposta publicada. Ela já aparece para a comunidade." };
}

export async function toggleSupportAction(formData: FormData) {
  const id = z.uuid().parse(formData.get("proposalId"));
  const supported = formData.get("supported") === "true";
  const ctx = await context("/cidadao/participacao");
  if (!ctx) return;
  if (supported) await ctx.db.from("proposal_supports").delete().eq("proposal_id", id).eq("citizen_id", ctx.viewer.userId);
  else await ctx.db.from("proposal_supports").insert({ proposal_id: id, citizen_id: ctx.viewer.userId });
  revalidatePath("/cidadao/participacao");
  revalidatePath("/participacao");
  revalidatePath(`/participacao/${id}`);
  revalidatePath("/");
}

export async function addCommentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = commentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Revise o comentário.", fieldErrors(parsed.error));
  const ctx = await context("/cidadao/participacao");
  if (!ctx) return fail("Sua conta não pode comentar agora.");
  if (!limit(ctx.viewer.userId, "comment", 30)) return fail("Limite de comentários por hora atingido.");
  const { error } = await ctx.db.from("proposal_comments").insert({
    proposal_id: parsed.data.proposalId, parent_id: parsed.data.parentId || null, author_id: ctx.viewer.userId, body: parsed.data.body,
  });
  if (error) return fail(dbError(error, "Não foi possível comentar."));
  revalidatePath(`/cidadao/participacao/${parsed.data.proposalId}`);
  revalidatePath(`/participacao/${parsed.data.proposalId}`);
  return { status: "success", message: "Comentário publicado." };
}

export async function deleteOwnContentAction(formData: FormData) {
  const type = z.enum(["proposal", "comment"]).parse(formData.get("type"));
  const id = z.uuid().parse(formData.get("id"));
  const ctx = await context("/cidadao/participacao");
  if (!ctx) return;
  const table = type === "proposal" ? "proposals" : "proposal_comments";
  await ctx.db.from(table).update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("author_id", ctx.viewer.userId);
  revalidatePath("/cidadao/participacao");
}

export async function reportContentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = reportSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Escolha o motivo da denúncia.", fieldErrors(parsed.error));
  const ctx = await context("/cidadao/participacao");
  if (!ctx) return fail("Operação indisponível.");
  const d = parsed.data;
  const { error } = await ctx.db.from("content_reports").insert({
    reporter_id: ctx.viewer.userId, proposal_id: d.targetType === "proposal" ? d.targetId : null, comment_id: d.targetType === "comment" ? d.targetId : null,
    reason: d.reason, details: d.details || null,
  });
  if (error) return fail(error.code === "23505" ? "Você já denunciou este conteúdo; a moderação vai analisar." : dbError(error, "Não foi possível registrar a denúncia."));
  return { status: "success", message: "Denúncia enviada à moderação." };
}

export async function votePollAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const poll = z.uuid().safeParse(formData.get("pollId"));
  const option = z.uuid().safeParse(formData.get("optionId"));
  if (!poll.success || !option.success) return fail("Escolha uma opção.");
  const ctx = await context("/cidadao/enquetes");
  if (!ctx) return fail("Sua conta não pode votar agora.");
  const { error } = await ctx.db.from("poll_votes").insert({ poll_id: poll.data, option_id: option.data, citizen_id: ctx.viewer.userId });
  if (error) return fail(error.code === "23505" ? "Você já votou nesta enquete. Cada conta vota uma vez." : dbError(error, "A enquete não está aberta para votos."));
  revalidatePath("/cidadao/enquetes");
  revalidatePath("/enquetes");
  revalidatePath(`/enquetes/${poll.data}`);
  revalidatePath("/");
  return { status: "success", message: "Voto registrado." };
}

// ── Avisos e perfil ──────────────────────────────────────────────────
export async function markNotificationsReadAction(formData: FormData) {
  const ctx = await context("/cidadao/avisos");
  if (!ctx) return;
  const id = formData.get("id");
  let q = ctx.db.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (typeof id === "string" && z.uuid().safeParse(id).success) q = q.eq("id", id);
  await q;
  revalidatePath("/cidadao", "layout");
}

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Revise os campos destacados.", fieldErrors(parsed.error));
  const ctx = await context("/cidadao/perfil");
  if (!ctx) return fail("Operação indisponível.");
  const d = parsed.data;
  const { error } = await ctx.db.from("profiles").update({
    full_name: d.fullName, display_name: d.displayName || null, phone: d.phone || null, neighborhood: d.neighborhood || null,
  }).eq("id", ctx.viewer.userId);
  if (error) return fail(dbError(error, "Não foi possível salvar."));
  revalidatePath("/cidadao", "layout");
  return { status: "success", message: "Dados atualizados." };
}

export async function updatePreferencesAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await context("/cidadao/perfil");
  if (!ctx) return fail("Operação indisponível.");
  const { error } = await ctx.db.from("notification_preferences").upsert({
    user_id: ctx.viewer.userId,
    email_requests: formData.get("email_requests") === "true",
    email_appointments: formData.get("email_appointments") === "true",
    email_notices: formData.get("email_notices") === "true",
    updated_at: new Date().toISOString(),
  });
  if (error) return fail(dbError(error, "Não foi possível salvar as preferências."));
  return { status: "success", message: "Preferências salvas. O envio de e-mails depende da configuração de um provedor." };
}
