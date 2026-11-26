import "server-only";
import { createSupabaseServerClient, type ServerSupabase } from "@/lib/supabase/server";
import type { DataState } from "@/domain/status";

type PgResult<T> = { data: T | null; error: { message: string; code?: string } | null; count?: number | null };

/**
 * Executa uma consulta com o cliente do usuário (RLS sempre aplicada) e traduz para DataState.
 * Mensagens de erro do banco ficam no log do servidor; o usuário recebe texto genérico.
 */
export async function runList<T>(fn: (db: ServerSupabase) => PromiseLike<PgResult<T[]>>): Promise<DataState<T[]>> {
  const db = await createSupabaseServerClient();
  if (!db) return { state: "not_configured" };
  try {
    const { data, error } = await fn(db);
    if (error) {
      console.error("[utopy:query]", error.code, error.message);
      return { state: "error", message: "A consulta falhou. Tente novamente em instantes." };
    }
    return data && data.length > 0 ? { state: "ok", data } : { state: "empty" };
  } catch (e) {
    console.error("[utopy:query]", e);
    return { state: "error", message: "Serviço de dados indisponível no momento." };
  }
}

export async function runOne<T>(fn: (db: ServerSupabase) => PromiseLike<PgResult<T>>): Promise<DataState<T>> {
  const db = await createSupabaseServerClient();
  if (!db) return { state: "not_configured" };
  try {
    const { data, error } = await fn(db);
    if (error) {
      console.error("[utopy:query]", error.code, error.message);
      return { state: "error", message: "A consulta falhou. Tente novamente em instantes." };
    }
    return data ? { state: "ok", data } : { state: "empty" };
  } catch (e) {
    console.error("[utopy:query]", e);
    return { state: "error", message: "Serviço de dados indisponível no momento." };
  }
}

/** Contagem exata via head request. Zero real é "ok: 0" — diferente de "não integrado". */
export async function runCount(fn: (db: ServerSupabase) => PromiseLike<PgResult<unknown>>): Promise<DataState<number>> {
  const db = await createSupabaseServerClient();
  if (!db) return { state: "not_configured" };
  try {
    const { count, error } = await fn(db);
    if (error) {
      console.error("[utopy:count]", error.code, error.message);
      return { state: "error", message: "A consulta falhou." };
    }
    return { state: "ok", data: count ?? 0 };
  } catch (e) {
    console.error("[utopy:count]", e);
    return { state: "error", message: "Serviço de dados indisponível." };
  }
}
