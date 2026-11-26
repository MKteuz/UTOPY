import "server-only";
import { runList } from "./query";
import type { DataState } from "@/domain/status";

export type ReportRow = { status: string; kind: string; department_id: string | null; submitted_at: string | null; closed_at: string | null; departments: { name: string } | null };

/** Base de relatórios: SOMENTE registros que o RLS permite ao usuário. Período por data de envio. */
export async function loadRequestReport(from?: string, to?: string): Promise<DataState<ReportRow[]>> {
  return runList<ReportRow>((db) => {
    let q = db.from("service_requests").select("status, kind, department_id, submitted_at, closed_at, departments(name)").neq("status", "draft");
    if (from) q = q.gte("submitted_at", `${from}T00:00:00-03:00`);
    if (to) q = q.lte("submitted_at", `${to}T23:59:59-03:00`);
    return q.limit(10000) as never;
  });
}

export function aggregate<T>(rows: T[], key: (r: T) => string) {
  const m = new Map<string, number>();
  rows.forEach((r) => m.set(key(r), (m.get(key(r)) ?? 0) + 1));
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}
