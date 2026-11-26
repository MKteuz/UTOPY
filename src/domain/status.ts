/** Situação de dados exibida ao usuário. Nunca convertemos estas situações em números fictícios. */
export type DataState<T> =
  | { state: "ok"; data: T }
  | { state: "empty" }
  | { state: "not_configured" }
  | { state: "unavailable"; reason?: string }
  | { state: "error"; message: string };

export const ok = <T,>(data: T): DataState<T> => ({ state: "ok", data });

export function fromList<T>(rows: T[] | null | undefined): DataState<T[]> {
  return rows && rows.length > 0 ? { state: "ok", data: rows } : { state: "empty" };
}

export const INFORMATION_REQUEST_STATUSES = ["submitted", "in_analysis", "answered", "partially_answered", "denied", "closed"] as const;
export type InformationRequestStatus = (typeof INFORMATION_REQUEST_STATUSES)[number];
export const INFORMATION_REQUEST_STATUS_LABEL: Record<InformationRequestStatus, string> = {
  submitted: "Registrado",
  in_analysis: "Em análise",
  answered: "Respondido",
  partially_answered: "Respondido parcialmente",
  denied: "Acesso negado",
  closed: "Encerrado",
};

export const APPOINTMENT_STATUSES = ["booked", "cancelled_by_citizen", "cancelled_by_staff", "attended", "no_show"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  booked: "Agendado",
  cancelled_by_citizen: "Cancelado por você",
  cancelled_by_staff: "Cancelado pela equipe",
  attended: "Realizado",
  no_show: "Não compareceu",
};

export const PUBLICATION_STATUSES = ["draft", "in_review", "approved", "published", "archived"] as const;
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];
export const PUBLICATION_STATUS_LABEL: Record<PublicationStatus, string> = {
  draft: "Rascunho",
  in_review: "Em revisão",
  approved: "Aprovado",
  published: "Publicado",
  archived: "Arquivado",
};

export const PROPOSAL_STATUSES = ["published", "under_review", "answered", "linked_to_work", "archived", "hidden"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];
export const PROPOSAL_STATUS_LABEL: Record<ProposalStatus, string> = {
  published: "Aberta",
  under_review: "Em análise pela gestão",
  answered: "Respondida",
  linked_to_work: "Vinculada a obra",
  archived: "Arquivada",
  hidden: "Oculta por moderação",
};

export const CITIZEN_STATUSES = ["pending", "active", "blocked", "closed"] as const;
export type CitizenStatus = (typeof CITIZEN_STATUSES)[number];
export const CITIZEN_STATUS_LABEL: Record<CitizenStatus, string> = {
  pending: "Aguardando aprovação",
  active: "Ativa",
  blocked: "Bloqueada",
  closed: "Encerrada",
};

export const STAFF_STATUSES = ["invited", "active", "blocked", "revoked"] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];
export const STAFF_STATUS_LABEL: Record<StaffStatus, string> = {
  invited: "Convite enviado",
  active: "Ativo",
  blocked: "Bloqueado",
  revoked: "Acesso revogado",
};
