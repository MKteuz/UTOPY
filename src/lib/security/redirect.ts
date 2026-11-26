/**
 * Aceita apenas caminhos internos ("/algo"), recusando URLs absolutas, "//host" e "/\\host".
 * Evita redirecionamento aberto em ?next= e nos callbacks de autenticação.
 */
export function safeRedirectPath(value: unknown, fallback = "/cidadao"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(value)) return fallback;
  try {
    const u = new URL(value, "http://utopy.local");
    if (u.origin !== "http://utopy.local") return fallback;
    return u.pathname + u.search;
  } catch {
    return fallback;
  }
}
