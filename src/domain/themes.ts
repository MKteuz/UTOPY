/** Categorias temáticas comuns a enquetes, assuntos locais e obras (espelha public.is_valid_theme). */
export const THEMES = ["infraestrutura", "educacao", "saude", "meio_ambiente", "seguranca", "cultura", "mobilidade", "lazer", "alimentacao_escolar", "geral"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_LABEL: Record<Theme, string> = {
  infraestrutura: "Infraestrutura",
  educacao: "Educação",
  saude: "Saúde",
  meio_ambiente: "Meio ambiente",
  seguranca: "Segurança",
  cultura: "Cultura",
  mobilidade: "Mobilidade",
  lazer: "Lazer",
  alimentacao_escolar: "Alimentação escolar",
  geral: "Geral",
};
export const isTheme = (v: unknown): v is Theme => typeof v === "string" && (THEMES as readonly string[]).includes(v);
export const themeLabel = (v: string) => (isTheme(v) ? THEME_LABEL[v] : v);

/** Classificação obrigatória de toda informação local publicada. */
export const CLASSIFICATIONS = ["official", "historical", "news", "community"] as const;
export type Classification = (typeof CLASSIFICATIONS)[number];
export const CLASSIFICATION_LABEL: Record<Classification, string> = {
  official: "Informação oficial",
  historical: "Registro histórico",
  news: "Notícia",
  community: "Proposta comunitária",
};
export const CLASSIFICATION_TONE: Record<Classification, "info" | "neutral" | "warning" | "success"> = {
  official: "info", historical: "neutral", news: "warning", community: "success",
};

export const MAP_KIND_LABEL: Record<string, string> = {
  school: "Escola", public_space: "Espaço público", public_service: "Serviço público", work: "Obra", issue: "Problema documentado", interest: "Interesse público",
};

/** Cores por tipo de ponto: contraste suficiente sobre o mapa claro do OpenStreetMap. */
export const MAP_KIND_COLOR: Record<string, string> = {
  school: "#235347", public_space: "#4a7c59", public_service: "#163832", work: "#9a6b00", issue: "#b3261e", interest: "#3d5a80",
};

/** Situação de uma enquete calculada a partir das datas (o status "published" vale para abertas e encerradas). */
export function pollPhase(p: { opens_at: string | null; closes_at: string | null }, now = Date.now()): "scheduled" | "open" | "closed" {
  if (p.opens_at && new Date(p.opens_at).getTime() > now) return "scheduled";
  if (p.closes_at && new Date(p.closes_at).getTime() <= now) return "closed";
  return "open";
}
export const POLL_PHASE_LABEL = { scheduled: "Agendada", open: "Aberta", closed: "Encerrada" } as const;

/** Percentuais que somam exatamente 100 (maior resto), calculados só sobre votos reais. */
export function percentages(votes: number[]): number[] {
  const total = votes.reduce((a, b) => a + b, 0);
  if (total === 0) return votes.map(() => 0);
  const raw = votes.map((v) => (v * 100) / total);
  const floor = raw.map(Math.floor);
  let rest = 100 - floor.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - floor[i]!, i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (rest <= 0) break; floor[i]! += 1; rest -= 1; }
  return floor;
}

/** Relevância de proposta: só participação real (apoios pesam mais que comentários), desempate pela mais recente. */
export function proposalRelevance(p: { support_count: number; comment_count: number }) {
  return p.support_count * 2 + p.comment_count;
}
