/**
 * Solicitações de atendimento (protocolos). Três naturezas compartilham o mesmo ciclo,
 * mas com categorias, campos e visibilidade próprios. Denúncia/ouvidoria e LAI/e-SIC
 * têm domínios SEPARADOS (ver ombudsman.ts e information-requests.ts).
 */
export const REQUEST_KINDS = ["service_request", "urban_report", "school_infrastructure"] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];

export const REQUEST_KIND_LABEL: Record<RequestKind, string> = {
  service_request: "Solicitação de serviço",
  urban_report: "Problema urbano",
  school_infrastructure: "Infraestrutura escolar",
};

export const REQUEST_STATUSES = [
  "draft",
  "submitted",
  "triage",
  "in_progress",
  "waiting_citizen",
  "resolved",
  "closed",
  "rejected",
  "cancelled",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  draft: "Rascunho",
  submitted: "Enviada",
  triage: "Em triagem",
  in_progress: "Em andamento",
  waiting_citizen: "Aguardando você",
  resolved: "Resolvida",
  closed: "Encerrada",
  rejected: "Não atendida",
  cancelled: "Cancelada",
};

export type Actor = "citizen" | "staff";

/** Transições permitidas e quem pode executá-las. Espelha public.request_transition_allowed(). */
export const REQUEST_TRANSITIONS: Record<RequestStatus, Partial<Record<RequestStatus, readonly Actor[]>>> = {
  draft: { submitted: ["citizen"], cancelled: ["citizen"] },
  submitted: { triage: ["staff"], rejected: ["staff"], cancelled: ["citizen"] },
  triage: { in_progress: ["staff"], waiting_citizen: ["staff"], rejected: ["staff"] },
  in_progress: { waiting_citizen: ["staff"], resolved: ["staff"] },
  waiting_citizen: { in_progress: ["citizen", "staff"], cancelled: ["citizen"] },
  resolved: { closed: ["staff", "citizen"], in_progress: ["staff"] },
  closed: {},
  rejected: {},
  cancelled: {},
};

export function canTransition(from: RequestStatus, to: RequestStatus, actor: Actor): boolean {
  return REQUEST_TRANSITIONS[from][to]?.includes(actor) ?? false;
}

export function nextStatuses(from: RequestStatus, actor: Actor): RequestStatus[] {
  return (Object.entries(REQUEST_TRANSITIONS[from]) as [RequestStatus, readonly Actor[]][])
    .filter(([, actors]) => actors.includes(actor))
    .map(([to]) => to);
}

export const TERMINAL_STATUSES: readonly RequestStatus[] = ["closed", "rejected", "cancelled"];
export const isOpenStatus = (s: RequestStatus) => !TERMINAL_STATUSES.includes(s) && s !== "draft";

/** Transição exige justificativa registrada (auditoria e transparência ao cidadão). */
export const requiresReason = (to: RequestStatus) => to === "rejected" || to === "cancelled" || to === "waiting_citizen";

export const LOCATION_PRECISION = ["none", "approximate", "exact"] as const;
export type LocationPrecision = (typeof LOCATION_PRECISION)[number];
export const LOCATION_PRECISION_LABEL: Record<LocationPrecision, string> = {
  none: "Sem localização",
  approximate: "Localização aproximada",
  exact: "Localização exata",
};
