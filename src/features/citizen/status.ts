import type { Tone } from "@/components/ui/tag";
import type { RequestStatus } from "@/domain/requests";

export const REQUEST_STATUS_TONE: Record<RequestStatus, Tone> = {
  draft: "neutral", submitted: "info", triage: "info", in_progress: "accent", waiting_citizen: "warning",
  resolved: "success", closed: "neutral", rejected: "danger", cancelled: "neutral",
};

export const EVENT_LABEL: Record<string, string> = {
  created: "Rascunho criado", submitted: "Solicitação enviada", status_changed: "Situação atualizada", assigned: "Responsável definido",
  forwarded: "Encaminhada", priority_changed: "Prioridade ajustada", public_response: "Resposta da equipe", citizen_complement: "Complemento enviado", attachment_added: "Anexo adicionado",
};
