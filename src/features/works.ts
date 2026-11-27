export const WORK_STATUS_LABEL: Record<string, string> = {
  planned: "Planejada", bidding: "Em licitação", contracted: "Contratada", in_progress: "Em andamento", paused: "Suspensa", completed: "Concluída", cancelled: "Cancelada",
};
export const WORK_STATUS_TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  planned: "neutral", bidding: "info", contracted: "info", in_progress: "info", paused: "warning", completed: "success", cancelled: "danger",
};
/** Filtros públicos na ordem do ciclo administrativo. */
export const WORK_FILTERS = ["planned", "bidding", "contracted", "in_progress", "completed", "paused"] as const;

export const formatBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
