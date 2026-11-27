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
    const path = u.pathname + u.search;
    // A normalização pode produzir "//host" (ex.: "/..//host"), que o navegador lê como outro domínio.
    if (path.startsWith("//") || path.startsWith("/\\")) return fallback;
    return path;
  } catch {
    return fallback;
  }
}
