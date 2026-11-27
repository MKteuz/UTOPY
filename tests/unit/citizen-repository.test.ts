import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O portal do cidadão confiava só no RLS. Para um servidor (que pelo RLS lê os registros do seu
 * escopo), "Meus protocolos" listava solicitações de outras pessoas, e o detalhe mostrava eventos
 * internos. As consultas "minhas" precisam filtrar explicitamente pelo dono.
 */
type Call = { table: string; ops: [string, unknown[]][] };
const calls: Call[] = [];

function builder(table: string) {
  const call: Call = { table, ops: [] };
  calls.push(call);
  const result = Promise.resolve({ data: [], error: null, count: 0 });
  const proxy: unknown = new Proxy(
    {},
    {
      get(_t, prop: string) {
        if (prop === "then") return result.then.bind(result);
        return (...args: unknown[]) => {
          call.ops.push([prop, args]);
          return proxy;
        };
      },
    },
  );
  return proxy;
}

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ from: (t: string) => builder(t) }),
}));

const repo = await import("@/server/repositories/citizen");
const ME = "11111111-1111-4111-8111-111111111111";
const has = (c: Call, op: string, ...args: unknown[]) => c.ops.some(([o, a]) => o === op && JSON.stringify(a) === JSON.stringify(args));

beforeEach(() => {
  calls.length = 0;
});

describe("consultas do portal do cidadão filtram pelo dono", () => {
  it.each([
    ["listMyRequests", () => repo.listMyRequests(ME, {}), "service_requests", "citizen_id"],
    ["listMyInformationRequests", () => repo.listMyInformationRequests(ME), "information_requests", "requester_id"],
    ["listMyOmbudsmanReports", () => repo.listMyOmbudsmanReports(ME), "ombudsman_reports", "reporter_id"],
    ["listMyAppointments", () => repo.listMyAppointments(ME), "appointments", "citizen_id"],
  ] as const)("%s", async (_n, run, table, column) => {
    await run();
    const c = calls.find((x) => x.table === table)!;
    expect(has(c, "eq", column, ME)).toBe(true);
  });

  it("detalhe do protocolo: só do dono, sem eventos nem anexos internos", async () => {
    await repo.getMyRequest(ME, "22222222-2222-4222-8222-222222222222");
    const c = calls.find((x) => x.table === "service_requests")!;
    expect(has(c, "eq", "citizen_id", ME)).toBe(true);
    expect(has(c, "eq", "service_request_events.visible_to_citizen", true)).toBe(true);
    expect(has(c, "eq", "service_request_attachments.internal_only", false)).toBe(true);
  });
});
