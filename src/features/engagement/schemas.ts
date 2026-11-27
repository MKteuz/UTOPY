import { z } from "zod";
import { CLASSIFICATIONS, THEMES } from "@/domain/themes";

/** Validação de entrada das ações de participação e do painel de conteúdo local. */
const uuid = z.uuid();
const txt = (min: number, max: number, label = "Campo") =>
  z.string().trim().min(min, { error: `${label}: use pelo menos ${min} caracteres.` }).max(max, { error: `${label}: no máximo ${max} caracteres.` });
export const httpsUrl = z.url({ protocol: /^https$/, error: "Use um link https:// válido." });
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

const dateTime = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, { error: "Data e hora inválidas." });
/** <input type="datetime-local"> chega sem fuso; a plataforma opera no horário de Brasília. */
export const toIso = (v: string) => new Date(`${v}:00-03:00`).toISOString();
const slug = z.string().trim().regex(/^[a-z0-9-]{3,80}$/, { error: "Use letras minúsculas, números e hífens (3 a 80)." });
const money = z.union([z.literal(""), z.string().trim().regex(/^\d{1,3}(\.?\d{3})*(,\d{2})?$|^\d+(\.\d{2})?$/, { error: "Valor inválido (ex.: 592.807,46)." })])
  .optional().transform((v) => (v ? Number(v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v) : null));

export const mealIdeaSchema = z.object({ title: txt(5, 120, "Título"), description: txt(20, 600, "Descrição") });

export const pollSchema = z.object({
  title: txt(5, 160, "Pergunta"),
  description: optText(160),
  context: optText(1500),
  category: z.enum(THEMES),
  opensAt: dateTime,
  closesAt: dateTime,
  options: z.string().transform((v) => v.split("\n").map((s) => s.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(120, { error: "Cada alternativa: no máximo 120 caracteres." })).min(2, { error: "Informe pelo menos 2 alternativas (uma por linha)." }).max(10, { error: "No máximo 10 alternativas." })),
  publish: z.literal("true").optional(),
  featured: z.literal("true").optional(),
  resultsPublic: z.literal("true").optional(),
}).refine((d) => toIso(d.closesAt) > toIso(d.opensAt), { path: ["closesAt"], error: "O encerramento deve ser depois da abertura." })
  .refine((d) => new Set(d.options.map((o) => o.toLowerCase())).size === d.options.length, { path: ["options"], error: "Há alternativas repetidas." });

export const pollEditSchema = z.object({
  pollId: uuid, title: txt(5, 160, "Pergunta"), description: optText(160), context: optText(1500), category: z.enum(THEMES),
  opensAt: dateTime, closesAt: dateTime, featured: z.literal("true").optional(), resultsPublic: z.literal("true").optional(),
}).refine((d) => toIso(d.closesAt) > toIso(d.opensAt), { path: ["closesAt"], error: "O encerramento deve ser depois da abertura." });

export const topicSchema = z.object({
  topicId: z.union([uuid, z.literal("")]).optional(),
  slug, title: txt(5, 160, "Título"), summary: txt(20, 400, "Resumo"), body: txt(20, 8000, "Texto"),
  classification: z.enum(CLASSIFICATIONS), category: z.enum(THEMES), locationText: optText(160),
  publishedOn: z.iso.date({ error: "Informe a data de publicação na origem." }), verifiedOn: z.iso.date({ error: "Informe a data da verificação." }),
  featured: z.literal("true").optional(),
  relatedPollId: z.union([uuid, z.literal("")]).optional().transform((v) => v || null),
  relatedWorkId: z.union([uuid, z.literal("")]).optional().transform((v) => v || null),
});

export const mapPlaceSchema = z.object({
  name: txt(3, 160, "Nome"), kind: z.enum(["school", "public_space", "public_service", "work", "issue", "interest"]),
  description: optText(600),
  latitude: z.coerce.number().min(-24.1, { error: "Fora de São Lourenço da Serra." }).max(-23.6, { error: "Fora de São Lourenço da Serra." }),
  longitude: z.coerce.number().min(-47.2, { error: "Fora de São Lourenço da Serra." }).max(-46.7, { error: "Fora de São Lourenço da Serra." }),
  precision: z.enum(["approximate", "exact"]),
  coordinatesSource: txt(5, 200, "Origem da coordenada"),
  sourceUrl: z.union([httpsUrl, z.literal("")]).optional().transform((v) => v || null),
  verifiedOn: z.iso.date({ error: "Informe a data da verificação." }),
  publish: z.literal("true").optional(),
});

export const workDetailsSchema = z.object({
  workId: uuid,
  status: z.enum(["planned", "bidding", "contracted", "in_progress", "paused", "completed", "cancelled"]),
  category: z.enum(THEMES),
  referenceValue: money, contractedValue: money, valueSource: optText(400),
  processReference: optText(200), infoDate: z.union([z.iso.date(), z.literal("")]).optional().transform((v) => v || null),
  statusNote: optText(400),
}).refine((d) => (d.referenceValue === null && d.contractedValue === null) || !!d.valueSource, { path: ["valueSource"], error: "Valor exige a fonte (edital, contrato…)." });
