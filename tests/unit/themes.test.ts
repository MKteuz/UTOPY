import { describe, expect, it } from "vitest";
import { percentages, pollPhase, proposalRelevance, THEMES } from "@/domain/themes";
import { readFileSync } from "node:fs";

describe("percentuais das enquetes", () => {
  it("sem votos, tudo zero (não inventa resultado)", () => {
    expect(percentages([0, 0, 0])).toEqual([0, 0, 0]);
  });
  it("somam exatamente 100 mesmo com dízimas", () => {
    const p = percentages([1, 1, 1]);
    expect(p.reduce((a, b) => a + b, 0)).toBe(100);
    expect(p.sort()).toEqual([33, 33, 34]);
  });
  it("proporção correta", () => {
    expect(percentages([3, 1])).toEqual([75, 25]);
  });
});

describe("fase da enquete", () => {
  const now = Date.parse("2026-12-01T12:00:00Z");
  it("agendada, aberta e encerrada pelas datas", () => {
    expect(pollPhase({ opens_at: "2026-12-02T00:00:00Z", closes_at: null }, now)).toBe("scheduled");
    expect(pollPhase({ opens_at: "2026-11-01T00:00:00Z", closes_at: "2027-01-01T00:00:00Z" }, now)).toBe("open");
    expect(pollPhase({ opens_at: null, closes_at: "2026-12-01T12:00:00Z" }, now)).toBe("closed");
  });
});

describe("relevância de propostas", () => {
  it("apoios pesam mais que comentários", () => {
    expect(proposalRelevance({ support_count: 3, comment_count: 0 })).toBeGreaterThan(proposalRelevance({ support_count: 0, comment_count: 5 }));
  });
});

describe("categorias", () => {
  it("espelham a função is_valid_theme do banco", () => {
    const sql = readFileSync("supabase/migrations/20261128000100_replica_engagement.sql", "utf8");
    const m = sql.match(/select t in \(([^)]+)\)/)!;
    const db = m[1]!.split(",").map((s) => s.trim().replace(/'/g, ""));
    expect(db).toEqual([...THEMES]);
  });
});
