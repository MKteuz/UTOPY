import "server-only";
import { redirect } from "next/navigation";
import { getViewer, type Viewer } from "./session";
import { hasAnyPermission, type Permission } from "@/domain/permissions";

export type UserViewer = Extract<Viewer, { kind: "user" }>;
export type GuardResult<V> = { ok: true; viewer: V } | { ok: false; reason: "not_configured" | "pending" | "blocked" | "closed" };

/**
 * Portal do cidadão. Visitante → login. Sem Supabase configurado → a página exibe
 * "configuração pendente" (nenhuma sessão é simulada). Conta pendente/bloqueada → aviso.
 */
export async function requireCitizen(next: string): Promise<GuardResult<UserViewer>> {
  const viewer = await getViewer();
  if (viewer.kind === "not_configured") return { ok: false, reason: "not_configured" };
  if (viewer.kind === "anonymous") redirect(`/entrar?next=${encodeURIComponent(next)}`);
  const status = viewer.profile?.citizen_status ?? "active";
  if (status !== "active") return { ok: false, reason: status };
  return { ok: true, viewer };
}

/**
 * Portal de gestão: exige vínculo de servidor ATIVO (e, se informado, a permissão em algum escopo).
 * O escopo exato de cada registro é verificado pelo banco (RLS / funções security definer).
 */
export async function requireStaff(next: string, permission?: Permission): Promise<GuardResult<UserViewer>> {
  const viewer = await getViewer();
  if (viewer.kind === "not_configured") return { ok: false, reason: "not_configured" };
  if (viewer.kind === "anonymous") redirect(`/entrar?perfil=equipe&next=${encodeURIComponent(next)}`);
  if (!viewer.staff || viewer.staff.status !== "active") redirect("/acesso-negado");
  if (permission && !hasAnyPermission(viewer.staff.assignments, permission)) redirect("/acesso-negado");
  return { ok: true, viewer };
}

export function can(viewer: UserViewer, permission: Permission) {
  return !!viewer.staff && viewer.staff.status === "active" && hasAnyPermission(viewer.staff.assignments, permission);
}
