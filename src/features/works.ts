export const WORK_STATUS_LABEL: Record<string, string> = {
  planned: "Planejada", bidding: "Em licitação", in_progress: "Em andamento", paused: "Paralisada", completed: "Concluída", cancelled: "Cancelada",
};
export const WORK_STATUS_TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  planned: "neutral", bidding: "info", in_progress: "info", paused: "warning", completed: "success", cancelled: "danger",
};
