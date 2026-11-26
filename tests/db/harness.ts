import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

/**
 * Banco de teste descartável. Requer Postgres acessível em TEST_DATABASE_URL
 * (padrão: postgres://postgres:postgres@127.0.0.1:5432). Fixtures existem SOMENTE aqui.
 */
const BASE = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5432";
const DB = "utopy_rls_test";
const root = join(import.meta.dirname, "..", "..");

export async function setupDatabase() {
  const admin = new pg.Client({ connectionString: `${BASE}/postgres` });
  await admin.connect();
  await admin.query(`drop database if exists ${DB} with (force)`);
  await admin.query(`create database ${DB}`);
  await admin.end();

  const client = new pg.Client({ connectionString: `${BASE}/${DB}` });
  await client.connect();
  await client.query(readFileSync(join(root, "tests/db/supabase-shim.sql"), "utf8"));
  const dir = join(root, "supabase/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await client.query(readFileSync(join(dir, file), "utf8"));
  }
  await client.query(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
  return client;
}

export type Db = pg.Client;

/** Executa `fn` como um usuário autenticado (ou anon), dentro de transação revertida ao final. */
export async function as<T>(db: Db, who: string | "anon", fn: (q: Db["query"]) => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    if (who === "anon") {
      await db.query("set local role anon");
      await db.query("select set_config('request.jwt.claims', '{}', true)");
    } else {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: who, role: "authenticated" })]);
    }
    return await fn(db.query.bind(db) as Db["query"]);
  } finally {
    await db.query("rollback");
  }
}

/** Igual a `as`, mas confirma a transação (para preparar estado entre etapas). */
export async function asCommit<T>(db: Db, who: string, fn: (q: Db["query"]) => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    await db.query("set local role authenticated");
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: who, role: "authenticated" })]);
    const out = await fn(db.query.bind(db) as Db["query"]);
    await db.query("commit");
    return out;
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}

export async function createUser(db: Db, name: string): Promise<string> {
  const { rows } = await db.query("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [
    `${name.toLowerCase()}@teste.invalid`,
    { full_name: name, accepted_terms: "true" },
  ]);
  return rows[0].id as string;
}
