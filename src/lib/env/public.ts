import { z } from "zod";

/**
 * Variáveis públicas (podem chegar ao navegador).
 * Ausência de configuração NÃO é erro: o app entra em modo "configuração pendente".
 * Valores mal formados, sim, são erro — e falham cedo, no servidor.
 */
const schema = z.object({
  NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20).optional(),
  NEXT_PUBLIC_ENABLE_DESIGN_SYSTEM: z.enum(["true", "false"]).default("false"),
});

const empty = (v: string | undefined) => (v && v.trim() !== "" ? v.trim() : undefined);

export const publicEnv = schema.parse({
  NEXT_PUBLIC_APP_URL: empty(process.env.NEXT_PUBLIC_APP_URL),
  NEXT_PUBLIC_SUPABASE_URL: empty(process.env.NEXT_PUBLIC_SUPABASE_URL),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: empty(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  NEXT_PUBLIC_ENABLE_DESIGN_SYSTEM: empty(process.env.NEXT_PUBLIC_ENABLE_DESIGN_SYSTEM),
});

export type SupabasePublicConfig = { url: string; publishableKey: string };

/** Retorna a configuração pública do Supabase, ou null quando ainda não foi fornecida. */
export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  const url = publicEnv.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && publishableKey ? { url, publishableKey } : null;
}

export const isSupabaseConfigured = () => getSupabasePublicConfig() !== null;
