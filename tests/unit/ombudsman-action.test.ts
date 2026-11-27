import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A ação da ouvidoria mudava a situação da manifestação e depois gravava o evento de histórico
 * sem conferir o resultado. Se a gravação falhasse, a situação mudava sem histórico nem resposta
 * e a tela dizia "Manifestação atualizada".
 */
const writes: string[] = [];
let eventError: { message: string; code?: string } | null = null;

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/server/auth/guards", () => ({
  requireStaff: async () => ({ ok: true, viewer: { userId: "staff-1", staff: { status: "active", assignments: [] } } }),
  can: () => true,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    from: (table: string) => ({
      insert: async () => {
        writes.push(`insert:${table}`);
        return { error: table === "ombudsman_events" ? eventError : null };
      },
      update: () => ({
        eq: async () => {
          writes.push(`update:${table}`);
          return { error: null };
        },
      }),
    }),
  }),
}));

const { updateOmbudsmanAction } = await import("@/server/actions/staff");

const form = () => {
  const fd = new FormData();
  fd.set("reportId", "33333333-3333-4333-8333-333333333333");
  fd.set("status", "answered");
  fd.set("body", "Resposta registrada pela ouvidoria.");
  fd.set("visible", "true");
  return fd;
};

beforeEach(() => {
  writes.length = 0;
  eventError = null;
});

describe("updateOmbudsmanAction", () => {
  it("falha ao gravar o histórico: não muda a situação e avisa o erro", async () => {
    eventError = { message: "insert failed" };
    const res = await updateOmbudsmanAction({ status: "idle" }, form());
    expect(res.status).toBe("error");
    expect(writes).not.toContain("update:ombudsman_reports");
  });

  it("sucesso: grava histórico e situação", async () => {
    const res = await updateOmbudsmanAction({ status: "idle" }, form());
    expect(res.status).toBe("success");
    expect(writes).toEqual(["insert:ombudsman_events", "update:ombudsman_reports"]);
  });
});
