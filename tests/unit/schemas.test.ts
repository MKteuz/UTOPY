import { describe, expect, it } from "vitest";
import { passwordSchema, signUpSchema } from "@/features/auth/schemas";
import { newRequestSchema, proposalSchema } from "@/features/citizen/schemas";
import { formatDate, formatRelative, initials } from "@/lib/formatting";

const id = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";

describe("cadastro", () => {
  it("exige senha forte, confirmação e aceite", () => {
    expect(passwordSchema.safeParse("curta1").success).toBe(false);
    expect(passwordSchema.safeParse("somenteletras").success).toBe(false);
    expect(passwordSchema.safeParse("senhaforte123").success).toBe(true);
    const base = { fullName: "Maria Silva", email: "Maria@Exemplo.com ", password: "senhaforte123", confirmPassword: "senhaforte123", acceptTerms: "true" };
    const ok = signUpSchema.safeParse(base);
    expect(ok.success && ok.data.email).toBe("maria@exemplo.com");
    expect(signUpSchema.safeParse({ ...base, confirmPassword: "outra12345" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, acceptTerms: undefined }).success).toBe(false);
  });
  it("não aceita campos de papel enviados pelo cliente", () => {
    const r = signUpSchema.safeParse({ fullName: "Maria", email: "m@e.com", password: "senhaforte123", confirmPassword: "senhaforte123", acceptTerms: "true", role: "admin" });
    expect(r.success && "role" in r.data).toBe(false);
  });
});

describe("solicitação", () => {
  const base = { kind: "service_request", categoryId: id, title: "Título ok", description: "Descrição com mais de vinte caracteres." };
  it("válida sem localização", () => { expect(newRequestSchema.safeParse(base).success).toBe(true); });
  it("infraestrutura escolar exige escola", () => { expect(newRequestSchema.safeParse({ ...base, kind: "school_infrastructure" }).success).toBe(false); });
  it("localização marcada exige descrição", () => { expect(newRequestSchema.safeParse({ ...base, locationPrecision: "exact" }).success).toBe(false); });
  it("descrição curta é recusada", () => { expect(newRequestSchema.safeParse({ ...base, description: "curta" }).success).toBe(false); });
});

describe("proposta", () => {
  it("aplica limites do protótipo", () => {
    expect(proposalSchema.safeParse({ topicId: id, title: "curto", problem: "x".repeat(30), proposal: "y".repeat(30) }).success).toBe(false);
    expect(proposalSchema.safeParse({ topicId: id, title: "Título adequado", problem: "x".repeat(30), proposal: "y".repeat(30) }).success).toBe(true);
  });
});

describe("formatação pt-BR", () => {
  it("datas no fuso de São Paulo", () => { expect(formatDate("2026-03-01T02:00:00Z")).toBe("28 fev 2026"); });
  it("tempo relativo consistente", () => {
    const now = new Date("2026-03-10T12:00:00Z");
    expect(formatRelative("2026-03-10T11:59:40Z", now)).toBe("agora");
    expect(formatRelative("2026-03-10T09:00:00Z", now)).toBe("há 3 horas");
    expect(formatRelative("2026-03-09T12:00:00Z", now)).toBe("ontem");
  });
  it("iniciais estáveis", () => { expect(initials("Ana Maria Souza")).toBe("AS"); expect(initials("")).toBe("?"); });
});
