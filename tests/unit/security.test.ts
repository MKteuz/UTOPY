import { describe, expect, it, beforeEach } from "vitest";
import { safeRedirectPath } from "@/lib/security/redirect";
import { checkFileBytes, sanitizeFileName } from "@/lib/security/files";
import { __resetRateLimit, rateLimit } from "@/lib/security/rate-limit";

describe("redirecionamento seguro", () => {
  it.each([
    ["/cidadao/protocolos", "/cidadao/protocolos"],
    ["/gestao?x=1", "/gestao?x=1"],
    ["https://evil.example", "/cidadao"],
    ["//evil.example/path", "/cidadao"],
    ["/\\evil.example", "/cidadao"],
    ["javascript:alert(1)", "/cidadao"],
    ["/ok\r\nSet-Cookie: x", "/cidadao"],
    [undefined, "/cidadao"],
    // Caminhos que só viram "//host" depois da normalização do URL
    ["/..//evil.example", "/cidadao"],
    ["/.//evil.example", "/cidadao"],
    ["/a/../..//evil.example/x", "/cidadao"],
  ])("%s → %s", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });

  it("nunca devolve caminho que o navegador leia como outro host", () => {
    for (const v of ["/..//evil.example", "/.//evil.example", "/%2e%2e//evil.example"]) {
      expect(new URL(safeRedirectPath(v), "https://utopy.vercel.app").host).toBe("utopy.vercel.app");
    }
  });
});

describe("validação de arquivos", () => {
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  it("aceita assinatura compatível", () => {
    expect(checkFileBytes(pdf, "application/pdf", 1000).ok).toBe(true);
    expect(checkFileBytes(png, "image/png", 1000).ok).toBe(true);
  });
  it("recusa conteúdo disfarçado", () => {
    expect(checkFileBytes(pdf, "image/png", 1000).ok).toBe(false);
    expect(checkFileBytes(new TextEncoder().encode("<script>"), "image/jpeg", 10).ok).toBe(false);
  });
  it("recusa tipos não permitidos, vazios e grandes", () => {
    expect(checkFileBytes(pdf, "application/x-msdownload", 10).ok).toBe(false);
    expect(checkFileBytes(pdf, "application/pdf", 0).ok).toBe(false);
    expect(checkFileBytes(pdf, "application/pdf", 11 * 1024 * 1024).ok).toBe(false);
  });
  it("sanitiza nomes", () => {
    expect(sanitizeFileName("../../etc/passwd")).not.toContain("/");
    expect(sanitizeFileName("foto ção.jpg")).toBe("foto ção.jpg");
  });
});

describe("limitador de tentativas", () => {
  beforeEach(() => __resetRateLimit());
  it("bloqueia após o limite e libera após a janela", () => {
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 1000, 0).ok).toBe(true);
    expect(rateLimit("k", 3, 1000, 10).ok).toBe(false);
    expect(rateLimit("k", 3, 1000, 1001).ok).toBe(true);
  });
});
