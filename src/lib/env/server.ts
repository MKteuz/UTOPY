import "server-only";
import { z } from "zod";

/** Variáveis exclusivas do servidor. Este módulo não pode ser importado por Client Components. */
const schema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20).optional(),
  UTOPY_INSTITUTIONAL_MODE: z.enum(["preparation", "authorized"]).default("preparation"),
});

const empty = (v: string | undefined) => (v && v.trim() !== "" ? v.trim() : undefined);

export const serverEnv = schema.parse({
  SUPABASE_SECRET_KEY: empty(process.env.SUPABASE_SECRET_KEY),
  UTOPY_INSTITUTIONAL_MODE: empty(process.env.UTOPY_INSTITUTIONAL_MODE),
});

export const isInstitutionallyAuthorized = () => serverEnv.UTOPY_INSTITUTIONAL_MODE === "authorized";
