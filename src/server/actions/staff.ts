"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/feedback/alert";
import { fieldErrors } from "@/features/auth/schemas";
import { REQUEST_STATUSES } from "@/domain/requests";
import { ROLES, type Permission } from "@/domain/permissions";
import { publicEnv } from "@/lib/env/public";
import { checkFile, sanitizeFileName } from "@/lib/security/files";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { can, requireStaff } from "@/server/auth/guards";

/**
 * Ações da gestão. Camadas de proteção:
 *  1) requireStaff + permissão em algum escopo (aqui);
 *  2) RLS e funções security definer verificam o ESCOPO do registro (secretaria/escola);
 *  3) auditoria gravada pelo banco.
 */
const ok = (message: string): FormState => ({ status: "success", message });
const fail = (message: string, errors?: Record<string, string>): FormState => ({ status: "error", message, fieldErrors: errors });
const uuid = z.uuid();
const optUuid = z.union([z.uuid(), z.literal("")]).optional().transform((v) => v || null);
const txt = (min: number, max: number) => z.string().trim().min(min, { error: `Use pelo menos ${min} caracteres.` }).max(max);

async function staffCtx(permission: Permission, path: string) {
  const guard = await requireStaff(path, permission);
  if (!guard.ok) return null;
  const db = await createSupabaseServerClient();
  return db ? { db, viewer: guard.viewer } : null;
}

function dbMsg(e: { code?: string; message?: string } | null, fallback: string) {
  if (!e) return fallback;
  console.error("[utopy:staff]", e.code, e.message);
  if (e.code === "42501") return "Sem permissão para este registro (fora do seu escopo).";
  if (e.code === "23505") return "Já existe um registro igual.";
  if (e.code === "23514") return "Dados incompatíveis com as regras do registro.";
  if (e.code === "P0001" && e.message) return e.message.charAt(0).toUpperCase() + e.message.slice(1) + ".";
  return fallback;
}

const parse = <T extends z.ZodType>(schema: T, fd: FormData) => schema.safeParse(Object.fromEntries(fd));

// ── Atendimento ──────────────────────────────────────────────────────
export async function transitionRequestAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ requestId: uuid, to: z.enum(REQUEST_STATUSES), reason: z.string().trim().max(1000).optional() }), fd);
  if (!r.success) return fail("Escolha a nova situação.", fieldErrors(r.error));
  const ctx = await staffCtx("requests.change_status", "/gestao/protocolos");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.rpc("transition_service_request", { p_request: r.data.requestId, p_to: r.data.to, p_reason: r.data.reason || null });
  if (error) return fail(dbMsg(error, "Transição não permitida."));
  revalidatePath(`/gestao/protocolos/${r.data.requestId}`);
  return ok("Situação atualizada e registrada no histórico.");
}

export async function assignRequestAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ requestId: uuid, departmentId: optUuid, assigneeId: optUuid, reason: txt(5, 500) }), fd);
  if (!r.success) return fail("Revise o encaminhamento.", fieldErrors(r.error));
  const ctx = await staffCtx("requests.assign", "/gestao/protocolos");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.rpc("assign_service_request", { p_request: r.data.requestId, p_department: r.data.departmentId, p_assignee: r.data.assigneeId, p_reason: r.data.reason });
  if (error) return fail(dbMsg(error, "Não foi possível encaminhar."));
  revalidatePath(`/gestao/protocolos/${r.data.requestId}`);
  return ok("Encaminhamento registrado.");
}

export async function setPriorityAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ requestId: uuid, priority: z.enum(["unset", "low", "normal", "high", "urgent"]), reason: txt(5, 500) }), fd);
  if (!r.success) return fail("Informe prioridade e justificativa.", fieldErrors(r.error));
  const ctx = await staffCtx("requests.triage", "/gestao/protocolos");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.rpc("set_service_request_priority", { p_request: r.data.requestId, p_priority: r.data.priority, p_reason: r.data.reason });
  if (error) return fail(dbMsg(error, "Não foi possível alterar a prioridade."));
  revalidatePath(`/gestao/protocolos/${r.data.requestId}`);
  return ok("Prioridade registrada.");
}

export async function postPublicMessageAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ requestId: uuid, body: txt(2, 4000) }), fd);
  if (!r.success) return fail("Escreva a resposta.", fieldErrors(r.error));
  const ctx = await staffCtx("requests.respond", "/gestao/protocolos");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("service_request_messages").insert({ request_id: r.data.requestId, author_id: ctx.viewer.userId, author_role: "staff", body: r.data.body });
  if (error) return fail(dbMsg(error, "Não foi possível enviar a resposta."));
  revalidatePath(`/gestao/protocolos/${r.data.requestId}`);
  return ok("Resposta enviada ao cidadão.");
}

export async function addInternalNoteAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ requestId: uuid, body: txt(2, 4000) }), fd);
  if (!r.success) return fail("Escreva a anotação.", fieldErrors(r.error));
  const ctx = await staffCtx("requests.internal_notes", "/gestao/protocolos");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("service_request_internal_notes").insert({ request_id: r.data.requestId, author_id: ctx.viewer.userId, body: r.data.body });
  if (error) return fail(dbMsg(error, "Não foi possível salvar a anotação."));
  revalidatePath(`/gestao/protocolos/${r.data.requestId}`);
  return ok("Anotação interna salva (não visível ao cidadão).");
}

// ── LAI e ouvidoria ──────────────────────────────────────────────────
export async function respondInformationRequestAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ requestId: uuid, status: z.enum(["in_analysis", "answered", "partially_answered", "denied", "closed"]), body: z.string().trim().max(8000).optional() }), fd);
  if (!r.success) return fail("Revise a resposta.", fieldErrors(r.error));
  const ctx = await staffCtx("information_requests.handle", "/gestao/acesso-informacao");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.rpc("respond_information_request", { p_request: r.data.requestId, p_status: r.data.status, p_body: r.data.body || null });
  if (error) return fail(dbMsg(error, "Não foi possível registrar."));
  revalidatePath("/gestao/acesso-informacao");
  return ok("Pedido atualizado.");
}

export async function updateOmbudsmanAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ reportId: uuid, status: z.enum(["in_analysis", "forwarded", "answered", "closed"]), body: z.string().trim().max(8000).optional(), visible: z.literal("true").optional() }), fd);
  if (!r.success) return fail("Revise os campos.", fieldErrors(r.error));
  const ctx = await staffCtx("ombudsman.handle", "/gestao/ouvidoria");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("ombudsman_reports").update({ status: r.data.status }).eq("id", r.data.reportId);
  if (error) return fail(dbMsg(error, "Não foi possível atualizar."));
  await ctx.db.from("ombudsman_events").insert({
    report_id: r.data.reportId, actor_id: ctx.viewer.userId, event_type: r.data.body ? (r.data.visible ? "answer" : "internal_note") : "status_changed",
    to_status: r.data.status, body: r.data.body || null, visible_to_reporter: r.data.visible === "true",
  });
  revalidatePath("/gestao/ouvidoria");
  return ok("Manifestação atualizada.");
}

// ── Agendamento ──────────────────────────────────────────────────────
export async function createUnitAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ departmentId: uuid, name: txt(3, 160), address: z.string().trim().max(200).optional(), sourceReference: txt(3, 300), isPublic: z.literal("true").optional() }), fd);
  if (!r.success) return fail("Revise a unidade.", fieldErrors(r.error));
  const ctx = await staffCtx("appointments.manage", "/gestao/agendamentos");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("service_units").insert({ department_id: r.data.departmentId, name: r.data.name, address: r.data.address || null, source_reference: r.data.sourceReference, is_public: !!r.data.isPublic });
  if (error) return fail(dbMsg(error, "Não foi possível cadastrar."));
  revalidatePath("/gestao/agendamentos");
  return ok("Unidade cadastrada.");
}

export async function createSchedulableServiceAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({
    departmentId: uuid, name: txt(3, 120), description: z.string().trim().max(500).optional(), requirements: z.string().trim().max(500).optional(),
    cancellationHours: z.union([z.coerce.number().int().min(0).max(720), z.literal("")]).optional(), windowDays: z.union([z.coerce.number().int().min(1).max(180), z.literal("")]).optional(),
  }), fd);
  if (!r.success) return fail("Revise o serviço.", fieldErrors(r.error));
  const ctx = await staffCtx("appointments.manage", "/gestao/agendamentos");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("schedulable_services").insert({
    department_id: r.data.departmentId, name: r.data.name, description: r.data.description || null, requirements: r.data.requirements || null,
    cancellation_min_hours: r.data.cancellationHours === "" || r.data.cancellationHours === undefined ? null : r.data.cancellationHours,
    booking_window_days: r.data.windowDays === "" || r.data.windowDays === undefined ? null : r.data.windowDays, is_active: false,
  });
  if (error) return fail(dbMsg(error, "Não foi possível cadastrar."));
  revalidatePath("/gestao/agendamentos");
  return ok("Serviço cadastrado como inativo. Ative-o depois de abrir horários.");
}

export async function toggleServiceAction(fd: FormData) {
  const id = uuid.parse(fd.get("id"));
  const ctx = await staffCtx("appointments.manage", "/gestao/agendamentos");
  if (!ctx) return;
  await ctx.db.from("schedulable_services").update({ is_active: fd.get("active") === "true" }).eq("id", id);
  revalidatePath("/gestao/agendamentos");
}

/** Abre horários em lote: data, hora inicial/final e duração. Datas em America/Sao_Paulo (UTC-3, sem horário de verão desde 2019). */
export async function createSlotsAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({
    serviceId: uuid, unitId: uuid, date: z.iso.date({ error: "Data inválida." }),
    start: z.string().regex(/^\d{2}:\d{2}$/), end: z.string().regex(/^\d{2}:\d{2}$/), minutes: z.coerce.number().int().min(5).max(240), capacity: z.coerce.number().int().min(1).max(50),
  }), fd);
  if (!r.success) return fail("Revise a grade de horários.", fieldErrors(r.error));
  const ctx = await staffCtx("appointments.manage", "/gestao/agendamentos");
  if (!ctx) return fail("Sem permissão.");
  const toDate = (hhmm: string) => new Date(`${r.data.date}T${hhmm}:00-03:00`);
  const slots: { service_id: string; unit_id: string; starts_at: string; ends_at: string; capacity: number; created_by: string }[] = [];
  for (let t = toDate(r.data.start); t.getTime() + r.data.minutes * 60000 <= toDate(r.data.end).getTime(); t = new Date(t.getTime() + r.data.minutes * 60000)) {
    if (t.getTime() <= Date.now()) continue;
    slots.push({ service_id: r.data.serviceId, unit_id: r.data.unitId, starts_at: t.toISOString(), ends_at: new Date(t.getTime() + r.data.minutes * 60000).toISOString(), capacity: r.data.capacity, created_by: ctx.viewer.userId });
  }
  if (!slots.length) return fail("Nenhum horário futuro no intervalo informado.");
  if (slots.length > 96) return fail("Intervalo grande demais: no máximo 96 horários por vez.");
  const { error } = await ctx.db.from("appointment_slots").insert(slots);
  if (error) return fail(dbMsg(error, "Não foi possível abrir os horários."));
  revalidatePath("/gestao/agendamentos");
  return ok(`${slots.length} horários abertos.`);
}

// ── Obras ────────────────────────────────────────────────────────────
const workSchema = z.object({
  title: txt(5, 160), description: txt(10, 4000), departmentId: uuid, status: z.enum(["planned", "bidding", "in_progress", "paused", "completed", "cancelled"]),
  locationText: z.string().trim().max(200).optional(), sourceReference: txt(3, 300), budgetReference: z.string().trim().max(300).optional(),
  progressPercent: z.union([z.coerce.number().int().min(0).max(100), z.literal("")]).optional(), progressCriteria: z.string().trim().max(300).optional(), progressSource: z.string().trim().max(300).optional(),
  publication: z.enum(["draft", "in_review", "published"]).default("draft"),
});
export async function createWorkAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(workSchema, fd);
  if (!r.success) return fail("Revise a obra.", fieldErrors(r.error));
  const d = r.data;
  const pct = d.progressPercent === "" || d.progressPercent === undefined ? null : d.progressPercent;
  if (pct !== null && (!d.progressCriteria || !d.progressSource)) return fail("Percentual exige critério e fonte.", { progressCriteria: "Informe o critério e a fonte do percentual." });
  const ctx = await staffCtx("works.manage", "/gestao/obras");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("works").insert({
    title: d.title, description: d.description, department_id: d.departmentId, status: d.status, location_text: d.locationText || null,
    location_precision: d.locationText ? "approximate" : "none", source_reference: d.sourceReference, budget_reference: d.budgetReference || null,
    progress_percent: pct, progress_criteria: pct !== null ? d.progressCriteria : null, progress_source: pct !== null ? d.progressSource : null,
    publication_status: d.publication, created_by: ctx.viewer.userId,
  });
  if (error) return fail(dbMsg(error, "Não foi possível cadastrar (publicar exige permissão works.publish)."));
  revalidatePath("/gestao/obras");
  return ok("Obra cadastrada.");
}

export async function setWorkPublicationAction(fd: FormData) {
  const id = uuid.parse(fd.get("id"));
  const status = z.enum(["draft", "in_review", "published", "archived"]).parse(fd.get("publication"));
  const ctx = await staffCtx("works.manage", "/gestao/obras");
  if (!ctx) return;
  await ctx.db.from("works").update({ publication_status: status }).eq("id", id);
  revalidatePath("/gestao/obras");
}

export async function addWorkUpdateAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ workId: uuid, title: txt(3, 160), body: txt(10, 4000), occurredOn: z.iso.date(), sourceReference: txt(3, 300), publish: z.literal("true").optional() }), fd);
  if (!r.success) return fail("Revise a atualização.", fieldErrors(r.error));
  const ctx = await staffCtx("works.manage", "/gestao/obras");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("work_updates").insert({
    work_id: r.data.workId, title: r.data.title, body: r.data.body, occurred_on: r.data.occurredOn, source_reference: r.data.sourceReference,
    publication_status: r.data.publish ? "published" : "draft", author_id: ctx.viewer.userId,
  });
  if (error) return fail(dbMsg(error, "Não foi possível registrar."));
  revalidatePath("/gestao/obras");
  return ok("Atualização registrada.");
}

// ── Comunicação ──────────────────────────────────────────────────────
export async function createNoticeAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({
    title: txt(5, 160), summary: z.string().trim().max(300).optional(), body: txt(20, 20000),
    topic: z.enum(["general", "education", "health", "transport", "works", "services"]), audience: z.enum(["public", "citizens", "school_community"]),
    departmentId: optUuid, sourceReference: z.string().trim().max(300).optional(),
  }), fd);
  if (!r.success) return fail("Revise o aviso.", fieldErrors(r.error));
  const ctx = await staffCtx("notices.draft", "/gestao/comunicacao");
  if (!ctx) return fail("Sem permissão.");
  const d = r.data;
  const { error } = await ctx.db.from("notices").insert({
    title: d.title, summary: d.summary || null, body: d.body, topic: d.topic, audience: d.audience, department_id: d.departmentId,
    source_reference: d.sourceReference || null, author_id: ctx.viewer.userId,
  });
  if (error) return fail(dbMsg(error, "Não foi possível salvar o rascunho."));
  revalidatePath("/gestao/comunicacao");
  return ok("Rascunho salvo. Envie para revisão quando estiver pronto.");
}

export async function reviewNoticeAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ noticeId: uuid, decision: z.enum(["submit", "approve", "publish", "return", "archive"]), note: z.string().trim().max(500).optional() }), fd);
  if (!r.success) return fail("Decisão inválida.");
  const ctx = await staffCtx("notices.draft", "/gestao/comunicacao");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.rpc("review_notice", { p_notice: r.data.noticeId, p_decision: r.data.decision, p_note: r.data.note || null });
  if (error) return fail(dbMsg(error, "Operação não permitida."));
  revalidatePath("/gestao/comunicacao");
  revalidatePath("/avisos");
  return ok("Fluxo do aviso atualizado.");
}

// ── Educação ─────────────────────────────────────────────────────────
export async function createCalendarEventAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({
    departmentId: uuid, schoolId: optUuid, title: txt(3, 160), kind: z.enum(["school_day", "holiday", "recess", "enrollment", "meeting", "event", "other"]),
    startsOn: z.iso.date(), endsOn: z.iso.date(), sourceReference: txt(3, 300), publish: z.literal("true").optional(),
  }), fd);
  if (!r.success) return fail("Revise a data.", fieldErrors(r.error));
  if (r.data.endsOn < r.data.startsOn) return fail("A data final é anterior à inicial.", { endsOn: "Data final inválida." });
  const ctx = await staffCtx("education.manage", "/gestao/educacao");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("school_calendar_events").insert({
    department_id: r.data.departmentId, school_id: r.data.schoolId, title: r.data.title, kind: r.data.kind, starts_on: r.data.startsOn, ends_on: r.data.endsOn,
    source_reference: r.data.sourceReference, publication_status: r.data.publish ? "published" : "draft", author_id: ctx.viewer.userId,
  });
  if (error) return fail(dbMsg(error, "Não foi possível salvar (publicar exige education.publish)."));
  revalidatePath("/gestao/educacao");
  return ok("Data registrada.");
}

export async function createEducationPostAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({
    departmentId: uuid, schoolId: optUuid, kind: z.enum(["enrollment_guidance", "project", "activity", "school_transport", "school_meals", "infrastructure"]),
    title: txt(3, 160), body: txt(10, 8000), sourceReference: txt(3, 300), publish: z.literal("true").optional(),
  }), fd);
  if (!r.success) return fail("Revise a publicação.", fieldErrors(r.error));
  const ctx = await staffCtx(fd.get("kind") === "school_transport" ? "school_transport.manage" : "education.manage", "/gestao/educacao");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("education_posts").insert({
    department_id: r.data.departmentId, school_id: r.data.schoolId, kind: r.data.kind, title: r.data.title, body: r.data.body, source_reference: r.data.sourceReference,
    publication_status: r.data.publish ? "published" : "draft", published_at: r.data.publish ? new Date().toISOString() : null, author_id: ctx.viewer.userId,
  });
  if (error) return fail(dbMsg(error, "Não foi possível salvar (publicar exige education.publish)."));
  revalidatePath("/gestao/educacao");
  return ok("Publicação registrada.");
}

export async function createSchoolAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({
    departmentId: uuid, name: txt(3, 160), inepCode: z.union([z.string().regex(/^\d{8}$/, { error: "Código INEP tem 8 dígitos." }), z.literal("")]).optional(),
    address: z.string().trim().max(200).optional(), phone: z.string().trim().max(30).optional(), email: z.union([z.email(), z.literal("")]).optional(),
    stages: z.string().trim().max(200).optional(), sourceReference: txt(3, 300), isPublic: z.literal("true").optional(),
  }), fd);
  if (!r.success) return fail("Revise a escola.", fieldErrors(r.error));
  const ctx = await staffCtx("education.publish", "/gestao/educacao");
  if (!ctx) return fail("Sem permissão.");
  const d = r.data;
  const { error } = await ctx.db.from("schools").insert({
    department_id: d.departmentId, name: d.name, inep_code: d.inepCode || null, address: d.address || null, public_phone: d.phone || null, public_email: d.email || null,
    stages: d.stages ? d.stages.split(",").map((s) => s.trim()).filter(Boolean) : [], source_reference: d.sourceReference, is_public: !!d.isPublic,
  });
  if (error) return fail(dbMsg(error, "Não foi possível cadastrar."));
  revalidatePath("/gestao/educacao");
  return ok("Escola cadastrada.");
}

// ── Documentos ───────────────────────────────────────────────────────
export async function createDocumentAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({
    title: txt(3, 200), docType: z.enum(["report", "budget", "contract", "law", "minutes", "notice", "other"]), origin: txt(2, 200),
    referenceDate: z.union([z.iso.date(), z.literal("")]).optional(), departmentId: optUuid, visibility: z.enum(["public", "internal", "restricted"]),
    externalUrl: z.union([z.url({ protocol: /^https$/ }), z.literal("")]).optional(), publish: z.literal("true").optional(),
  }), fd);
  if (!r.success) return fail("Revise o documento.", fieldErrors(r.error));
  const ctx = await staffCtx("documents.manage", "/gestao/documentos");
  if (!ctx) return fail("Sem permissão.");
  const file = fd.get("file");
  const d = r.data;
  let storage: { bucket: string; path: string; mime: string; size: number } | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.type !== "application/pdf") return fail("Envie o documento em PDF.");
    const check = await checkFile(file);
    if (!check.ok) return fail(check.error);
    const bucket = d.visibility === "public" ? "public-documents" : "internal-documents";
    const path = `${new Date().getFullYear()}/${randomUUID()}.pdf`;
    const up = await ctx.db.storage.from(bucket).upload(path, file, { contentType: "application/pdf", upsert: false });
    if (up.error) return fail("Falha no envio do arquivo (verifique a permissão de publicação).");
    storage = { bucket, path, mime: "application/pdf", size: file.size };
  }
  if (!storage && !d.externalUrl) return fail("Anexe o PDF ou informe o endereço oficial (https) do documento.");
  const { error } = await ctx.db.from("documents").insert({
    title: d.title, doc_type: d.docType, origin: d.origin, reference_date: d.referenceDate || null, department_id: d.departmentId, visibility: d.visibility,
    publication_status: d.publish ? "published" : "draft", storage_bucket: storage?.bucket ?? null, storage_path: storage?.path ?? null,
    external_url: d.externalUrl || null, mime_type: storage?.mime ?? null, size_bytes: storage?.size ?? null, responsible_id: ctx.viewer.userId,
  });
  if (error) return fail(dbMsg(error, "Não foi possível registrar (publicar exige documents.publish)."));
  revalidatePath("/gestao/documentos");
  revalidatePath("/transparencia");
  return ok(`Documento registrado${storage ? ` (${sanitizeFileName(file instanceof File ? file.name : "")})` : ""}.`);
}

// ── Moderação ────────────────────────────────────────────────────────
export async function moderateAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ type: z.enum(["proposal", "comment"]), id: uuid, action: z.enum(["hide", "restore", "answer", "archive", "dismiss_report"]), reason: txt(5, 500), response: z.string().trim().max(4000).optional() }), fd);
  if (!r.success) return fail("Informe a ação e a justificativa.", fieldErrors(r.error));
  const ctx = await staffCtx("participation.moderate", "/gestao/participacao");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.rpc("moderate_content", { p_type: r.data.type, p_id: r.data.id, p_action: r.data.action, p_reason: r.data.reason, p_response: r.data.response || null });
  if (error) return fail(dbMsg(error, "Não foi possível moderar."));
  revalidatePath("/gestao/participacao");
  return ok("Moderação registrada.");
}

// ── Equipes e permissões ─────────────────────────────────────────────
/** Convite de servidor: verificação de permissão com o cliente do usuário ANTES de usar a chave secreta. */
export async function inviteStaffAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ email: z.email({ error: "E-mail inválido." }), fullName: txt(3, 120), jobTitle: z.string().trim().max(120).optional() }), fd);
  if (!r.success) return fail("Revise o convite.", fieldErrors(r.error));
  const ctx = await staffCtx("staff.manage", "/gestao/equipes");
  if (!ctx || !can(ctx.viewer, "staff.manage")) return fail("Sem permissão.");
  const { data: allowed } = await ctx.db.rpc("has_global_permission", { perm: "staff.manage" });
  if (allowed !== true) return fail("Convites exigem permissão global de gestão de equipes.");
  const admin = createSupabaseAdminClient();
  if (!admin) return fail("A chave secreta do Supabase não está configurada no servidor. Convites indisponíveis.");
  const { data, error } = await admin.auth.admin.inviteUserByEmail(r.data.email, {
    redirectTo: `${publicEnv.NEXT_PUBLIC_APP_URL}/auth/confirm?next=/convite`,
    data: { full_name: r.data.fullName },
  });
  if (error || !data.user) return fail(error?.code === "email_exists" ? "Já existe uma conta com este e-mail. Peça ao administrador do banco a vinculação manual auditada." : "Não foi possível enviar o convite.");
  const ins = await admin.from("staff_members").insert({ user_id: data.user.id, status: "invited", job_title: r.data.jobTitle || null, invited_by: ctx.viewer.userId });
  if (ins.error) return fail("Convite enviado, mas o vínculo não foi registrado. Verifique a auditoria.");
  await admin.from("audit_log").insert({ actor_id: ctx.viewer.userId, action: "staff.invited", resource_type: "staff_member", resource_id: data.user.id, context: { job_title: r.data.jobTitle ?? null } });
  revalidatePath("/gestao/equipes");
  return ok("Convite enviado. Atribua os papéis em Permissões; o acesso só funciona após o aceite.");
}

export async function setStaffStatusAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ userId: uuid, status: z.enum(["active", "blocked", "revoked"]), reason: z.string().trim().max(500).optional() }), fd);
  if (!r.success) return fail("Revise a operação.");
  const ctx = await staffCtx("staff.manage", "/gestao/equipes");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.rpc("set_staff_status", { p_user: r.data.userId, p_status: r.data.status, p_reason: r.data.reason || null });
  if (error) return fail(dbMsg(error, "Não foi possível alterar o acesso."));
  if (r.data.status !== "active") {
    const admin = createSupabaseAdminClient();
    // Encerra sessões ativas imediatamente quando houver chave secreta; caso contrário, o RLS já bloqueia no próximo acesso.
    if (admin) await admin.auth.admin.signOut(r.data.userId).catch(() => undefined);
  }
  revalidatePath("/gestao/equipes");
  return ok("Acesso atualizado e auditado.");
}

export async function grantRoleAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ userId: uuid, role: z.enum(ROLES), departmentId: optUuid, schoolId: optUuid }), fd);
  if (!r.success) return fail("Revise a atribuição.", fieldErrors(r.error));
  const ctx = await staffCtx("permissions.manage", "/gestao/permissoes");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.rpc("grant_staff_role", { p_user: r.data.userId, p_role: r.data.role, p_department: r.data.departmentId, p_school: r.data.schoolId });
  if (error) return fail(dbMsg(error, "Não foi possível atribuir o papel."));
  revalidatePath("/gestao/permissoes");
  return ok("Papel atribuído e auditado.");
}

export async function revokeRoleAction(fd: FormData) {
  const id = uuid.parse(fd.get("assignmentId"));
  const ctx = await staffCtx("permissions.manage", "/gestao/permissoes");
  if (!ctx) return;
  await ctx.db.rpc("revoke_staff_role", { p_assignment: id });
  revalidatePath("/gestao/permissoes");
}

// ── Configurações ────────────────────────────────────────────────────
export async function createDepartmentAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ name: txt(2, 120), slug: z.string().regex(/^[a-z0-9-]{2,60}$/, { error: "Use letras minúsculas, números e hífen." }), kind: z.enum(["secretariat", "department", "unit"]), sourceReference: txt(3, 300) }), fd);
  if (!r.success) return fail("Revise o departamento.", fieldErrors(r.error));
  const ctx = await staffCtx("settings.manage", "/gestao/configuracoes");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("departments").insert({ name: r.data.name, slug: r.data.slug, kind: r.data.kind, source_reference: r.data.sourceReference });
  if (error) return fail(dbMsg(error, "Não foi possível cadastrar."));
  revalidatePath("/gestao/configuracoes");
  return ok("Departamento cadastrado.");
}

export async function createCategoryAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ kind: z.enum(["service_request", "urban_report", "school_infrastructure"]), name: txt(3, 100), description: z.string().trim().max(500).optional(), departmentId: uuid }), fd);
  if (!r.success) return fail("Revise a categoria.", fieldErrors(r.error));
  const ctx = await staffCtx("settings.manage", "/gestao/configuracoes");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("service_categories").insert({ kind: r.data.kind, name: r.data.name, description: r.data.description || null, default_department_id: r.data.departmentId, is_active: false });
  if (error) return fail(dbMsg(error, "Não foi possível cadastrar."));
  revalidatePath("/gestao/configuracoes");
  return ok("Categoria criada como inativa. Ative quando o responsável estiver definido.");
}

export async function toggleCategoryAction(fd: FormData) {
  const id = uuid.parse(fd.get("id"));
  const ctx = await staffCtx("settings.manage", "/gestao/configuracoes");
  if (!ctx) return;
  await ctx.db.from("service_categories").update({ is_active: fd.get("active") === "true" }).eq("id", id);
  revalidatePath("/gestao/configuracoes");
}

export async function createDataSourceAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ name: txt(3, 120), institution: txt(2, 160), method: z.enum(["manual", "api", "file_import"]), endpointReference: z.string().trim().max(300).optional(), updateFrequency: z.string().trim().max(80).optional() }), fd);
  if (!r.success) return fail("Revise a fonte.", fieldErrors(r.error));
  const ctx = await staffCtx("settings.manage", "/gestao/configuracoes");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("data_sources").insert({ name: r.data.name, institution: r.data.institution, method: r.data.method, endpoint_reference: r.data.endpointReference || null, update_frequency: r.data.updateFrequency || null });
  if (error) return fail(dbMsg(error, "Não foi possível registrar."));
  revalidatePath("/gestao/configuracoes");
  return ok("Fonte registrada como “não integrada”.");
}

export async function updateInstitutionalSettingsAction(_p: FormState, fd: FormData): Promise<FormState> {
  const r = parse(z.object({ channelAuthorized: z.literal("true").optional(), authorizationReference: z.string().trim().max(300).optional(), citizenRequiresApproval: z.literal("true").optional() }), fd);
  if (!r.success) return fail("Revise as configurações.");
  if (r.data.channelAuthorized && !r.data.authorizationReference) return fail("Informe a referência do ato de autorização.", { authorizationReference: "Obrigatório para marcar o canal como autorizado." });
  const ctx = await staffCtx("settings.manage", "/gestao/configuracoes");
  if (!ctx) return fail("Sem permissão.");
  const { error } = await ctx.db.from("institutional_settings").update({
    channel_authorized: !!r.data.channelAuthorized, authorization_reference: r.data.authorizationReference || null,
    authorized_at: r.data.channelAuthorized ? new Date().toISOString() : null, citizen_requires_approval: !!r.data.citizenRequiresApproval,
    updated_at: new Date().toISOString(), updated_by: ctx.viewer.userId,
  }).eq("id", true);
  if (error) return fail(dbMsg(error, "Não foi possível salvar."));
  revalidatePath("/", "layout");
  return ok("Configurações institucionais salvas e auditadas.");
}
