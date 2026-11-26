import { z } from "zod";
import { LOCATION_PRECISION, REQUEST_KINDS } from "@/domain/requests";

const uuid = z.uuid({ error: "Seleção inválida." });
const text = (min: number, max: number, label: string) =>
  z.string().trim().min(min, { error: `${label}: use pelo menos ${min} caracteres.` }).max(max, { error: `${label}: use no máximo ${max} caracteres.` });

export const newRequestSchema = z
  .object({
    kind: z.enum(REQUEST_KINDS),
    categoryId: uuid,
    schoolId: z.union([uuid, z.literal("")]).optional(),
    title: text(5, 120, "Título"),
    description: text(20, 4000, "Descrição"),
    locationPrecision: z.enum(LOCATION_PRECISION).default("none"),
    locationText: z.string().trim().max(200).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    publicVisibility: z.literal("true").optional(),
    intent: z.enum(["submit", "draft"]).default("submit"),
  })
  .superRefine((d, ctx) => {
    if (d.kind === "school_infrastructure" && !d.schoolId) ctx.addIssue({ code: "custom", path: ["schoolId"], message: "Escolha a escola." });
    if (d.locationPrecision !== "none" && !d.locationText && d.latitude === undefined)
      ctx.addIssue({ code: "custom", path: ["locationText"], message: "Descreva o local ou desmarque a localização." });
    if ((d.latitude === undefined) !== (d.longitude === undefined)) ctx.addIssue({ code: "custom", path: ["locationText"], message: "Coordenadas incompletas." });
  });

export const complementSchema = z.object({ requestId: uuid, body: text(2, 4000, "Mensagem") });
export const cancelSchema = z.object({ requestId: uuid, reason: text(5, 500, "Motivo") });

export const informationRequestSchema = z.object({
  subject: text(5, 160, "Assunto"),
  description: text(20, 5000, "Descrição"),
  format: z.enum(["digital", "in_person"]).default("digital"),
});

export const ombudsmanSchema = z.object({
  kind: z.enum(["complaint", "report", "suggestion", "praise", "request"]),
  subject: text(5, 160, "Assunto"),
  description: text(20, 6000, "Descrição"),
});

export const proposalSchema = z.object({
  topicId: uuid,
  title: text(10, 90, "Título"),
  problem: text(30, 600, "Problema"),
  proposal: text(30, 600, "Proposta"),
  beneficiaries: z.string().trim().max(140).optional(),
  neighborhood: z.string().trim().max(80).optional(),
});

export const commentSchema = z.object({ proposalId: uuid, parentId: z.union([uuid, z.literal("")]).optional(), body: text(3, 1000, "Comentário") });
export const reportSchema = z.object({
  targetType: z.enum(["proposal", "comment"]), targetId: uuid,
  reason: z.enum(["personal_data", "offensive", "spam", "misinformation", "other"]), details: z.string().trim().max(500).optional(),
});

export const profileSchema = z.object({
  fullName: text(3, 120, "Nome"),
  displayName: z.string().trim().max(60).optional(),
  phone: z.union([z.string().trim().regex(/^[0-9+() -]{8,20}$/, { error: "Telefone inválido." }), z.literal("")]).optional(),
  neighborhood: z.string().trim().max(80).optional(),
});
