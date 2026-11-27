import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A lista de propostas pede um item a mais para saber se existe próxima página.
 * O deslocamento era calculado com esse tamanho "+1" (11), então a página 2 começava no
 * item 11 e o item 10 nunca aparecia em página nenhuma.
 */
const ranges: [number, number][] = [];

function builder() {
  const result = Promise.resolve({ data: [], error: null });
  const proxy: unknown = new Proxy(
    {},
    {
      get(_t, prop: string) {
        if (prop === "then") return result.then.bind(result);
        return (...args: unknown[]) => {
          if (prop === "range") ranges.push(args as [number, number]);
          return proxy;
        };
      },
    },
  );
  return proxy;
}

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ from: () => builder() }),
}));

const { listPublicProposals } = await import("@/server/repositories/public-content");

beforeEach(() => {
  ranges.length = 0;
});

describe("paginação das propostas", () => {
  it.each([
    [1, [0, 10]],
    [2, [10, 20]],
    [3, [20, 30]],
  ] as const)("página %i lê 10 itens a partir do início certo, mais 1 para saber se há próxima", async (page, expected) => {
    await listPublicProposals({ page, pageSize: 10, lookahead: true });
    expect(ranges[0]).toEqual(expected);
  });

  it("sem lookahead, lê exatamente uma página", async () => {
    await listPublicProposals({ page: 2, pageSize: 10 });
    expect(ranges[0]).toEqual([10, 19]);
  });
});
