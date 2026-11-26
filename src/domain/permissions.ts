/**
 * Catálogo de permissões e papéis. ESPELHA o seed de supabase/migrations (tabelas roles/permissions).
 * O banco é a fonte de verdade para autorização (função public.has_permission);
 * este arquivo serve à interface (montar menus) e aos testes de consistência.
 */
export const PERMISSIONS = [
  "requests.read",
  "requests.triage",
  "requests.assign",
  "requests.respond",
  "requests.change_status",
  "requests.internal_notes",
  "ombudsman.read",
  "ombudsman.handle",
  "information_requests.read",
  "information_requests.handle",
  "appointments.manage",
  "works.manage",
  "works.publish",
  "notices.draft",
  "notices.approve",
  "education.manage",
  "education.publish",
  "school_transport.manage",
  "documents.manage",
  "documents.publish",
  "participation.moderate",
  "polls.manage",
  "citizens.approve",
  "staff.manage",
  "permissions.manage",
  "audit.read",
  "reports.read",
  "reports.export",
  "settings.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = [
  "admin",
  "department_manager",
  "service_desk",
  "ombudsman",
  "works_infrastructure",
  "auditor",
  "communication",
  "education_secretariat",
  "school_director",
  "school_coordinator",
  "school_transport",
] as const;

export type Role = (typeof ROLES)[number];

export type RoleScope = "global" | "department" | "school";

export const ROLE_DEFINITIONS: Record<Role, { label: string; scope: RoleScope; permissions: readonly Permission[] }> = {
  admin: { label: "Administrador geral", scope: "global", permissions: PERMISSIONS },
  department_manager: {
    label: "Gestor de secretaria/departamento",
    scope: "department",
    permissions: [
      "requests.read", "requests.triage", "requests.assign", "requests.respond", "requests.change_status",
      "requests.internal_notes", "appointments.manage", "notices.draft", "documents.manage", "reports.read",
    ],
  },
  service_desk: {
    label: "Atendimento",
    scope: "department",
    permissions: ["requests.read", "requests.triage", "requests.assign", "requests.respond", "requests.change_status", "requests.internal_notes"],
  },
  ombudsman: {
    label: "Ouvidoria",
    scope: "global",
    permissions: ["ombudsman.read", "ombudsman.handle", "information_requests.read", "information_requests.handle"],
  },
  works_infrastructure: {
    label: "Obras e infraestrutura",
    scope: "department",
    permissions: ["works.manage", "requests.read", "requests.respond", "requests.change_status", "requests.internal_notes"],
  },
  auditor: { label: "Auditoria/controladoria", scope: "global", permissions: ["audit.read", "reports.read"] },
  communication: {
    label: "Comunicação institucional",
    scope: "global",
    permissions: ["notices.draft", "notices.approve", "polls.manage", "participation.moderate", "documents.publish"],
  },
  education_secretariat: {
    label: "Secretaria de Educação",
    scope: "department",
    permissions: [
      "education.manage", "education.publish", "school_transport.manage", "requests.read", "requests.respond",
      "requests.change_status", "requests.internal_notes", "notices.draft", "reports.read",
    ],
  },
  school_director: {
    label: "Direção escolar",
    scope: "school",
    permissions: ["education.manage", "requests.read", "requests.internal_notes"],
  },
  school_coordinator: { label: "Coordenação escolar", scope: "school", permissions: ["education.manage"] },
  school_transport: { label: "Transporte escolar", scope: "department", permissions: ["school_transport.manage"] },
};

export type RoleAssignment = { role: Role; departmentId: string | null; schoolId: string | null };

/**
 * Avaliação local equivalente a public.has_permission(). Usada para navegação e testes;
 * a decisão final é sempre do banco (RLS + funções security definer).
 */
/** "Em algum escopo": serve apenas para montar a navegação (equivale a public.has_any_permission). */
export function hasAnyPermission(assignments: readonly RoleAssignment[], permission: Permission): boolean {
  return assignments.some((a) => ROLE_DEFINITIONS[a.role].permissions.includes(permission));
}

export function hasPermission(
  assignments: readonly RoleAssignment[],
  permission: Permission,
  scope: { departmentId?: string | null; schoolId?: string | null } = {},
): boolean {
  return assignments.some((a) => {
    if (!ROLE_DEFINITIONS[a.role].permissions.includes(permission)) return false;
    const global = a.departmentId === null && a.schoolId === null;
    if (global) return true;
    return (
      (a.departmentId !== null && a.departmentId === scope.departmentId) ||
      (a.schoolId !== null && a.schoolId === scope.schoolId)
    );
  });
}
