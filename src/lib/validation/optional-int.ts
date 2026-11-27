import { z } from "zod";

/**
 * Inteiro opcional vindo de formulário: "" (campo em branco) vira undefined.
 * Evita que z.coerce.number() transforme um campo vazio em 0.
 */
export function optionalInt(min: number, max: number) {
  return z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.coerce.number().int().min(min).max(max).optional(),
  );
}
