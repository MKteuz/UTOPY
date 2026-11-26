/**
 * Formatação centralizada pt-BR. Fuso fixo (America/Sao_Paulo) para que servidor e navegador
 * produzam o mesmo texto — sem divergência de hidratação.
 */
const TZ = "America/Sao_Paulo";

const dateFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TZ, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const longDateFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });

const toDate = (v: string | Date) => (v instanceof Date ? v : new Date(v));
const clean = (s: string) => s.replace(/\./g, "").replace(/\s+de\s+/g, " ");

export const formatDate = (v: string | Date) => clean(dateFmt.format(toDate(v)));
export const formatDateTime = (v: string | Date) => clean(dateTimeFmt.format(toDate(v))).replace(",", " ·");
export const formatTime = (v: string | Date) => timeFmt.format(toDate(v));
export const formatLongDate = (v: string | Date) => longDateFmt.format(toDate(v));

export function formatRelative(v: string | Date, now: Date = new Date()): string {
  const diffMs = now.getTime() - toDate(v).getTime();
  const min = Math.round(diffMs / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} ${h === 1 ? "hora" : "horas"}`;
  const d = Math.round(h / 24);
  if (d === 1) return "ontem";
  if (d < 30) return `há ${d} dias`;
  return formatDate(v);
}

export const formatInteger = (n: number) => new Intl.NumberFormat("pt-BR").format(n);

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function pluralize(n: number, one: string, many: string) {
  return `${formatInteger(n)} ${n === 1 ? one : many}`;
}
