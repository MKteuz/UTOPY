import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * O cliente Supabase (createServerClient) usa o fluxo PKCE por padrão: com os modelos de
 * e-mail padrão, confirmação e recuperação voltam com "?code=". A rota precisa trocar o código
 * pela sessão; antes só aceitava "token_hash" e mandava o usuário para "link expirado".
 */
const exchangeCodeForSession = vi.fn();
const verifyOtp = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { exchangeCodeForSession, verifyOtp } }),
}));

const { GET } = await import("@/app/auth/confirm/route");
const call = (qs: string) => GET(new NextRequest(`https://utopy.vercel.app/auth/confirm?${qs}`));

beforeEach(() => {
  exchangeCodeForSession.mockReset();
  verifyOtp.mockReset();
});

describe("/auth/confirm", () => {
  it("troca o code (PKCE) pela sessão e segue para o destino interno", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const res = await call("code=abc123&next=/redefinir-senha");
    expect(exchangeCodeForSession).toHaveBeenCalledWith("abc123");
    expect(res.headers.get("location")).toBe("https://utopy.vercel.app/redefinir-senha");
  });

  it("code que não gera sessão (outro aparelho) orienta a entrar com a senha", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: { message: "invalid" } });
    const res = await call("code=ruim&next=/redefinir-senha");
    expect(res.headers.get("location")).toBe("https://utopy.vercel.app/entrar?confirmado=1");
  });

  it("code com destino externo continua preso ao próprio site", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const res = await call("code=abc&next=/..//evil.example");
    expect(new URL(res.headers.get("location")!).host).toBe("utopy.vercel.app");
  });

  it("mantém o fluxo token_hash existente", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    const res = await call("token_hash=h&type=recovery&next=/redefinir-senha");
    expect(verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "h" });
    expect(res.headers.get("location")).toBe("https://utopy.vercel.app/redefinir-senha");
  });
});
