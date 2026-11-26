import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CitizenStatus, StaffStatus } from "@/domain/status";
import { ROLES, type Role, type RoleAssignment } from "@/domain/permissions";

export type Profile = {
  id: string; full_name: string; display_name: string | null; phone: string | null; neighborhood: string | null;
  citizen_status: CitizenStatus; status_reason: string | null; created_at: string;
};

export type Viewer =
  | { kind: "not_configured" }
  | { kind: "anonymous" }
  | {
      kind: "user";
      userId: string;
      email: string | null;
      profile: Profile | null;
      staff: { status: StaffStatus; jobTitle: string | null; assignments: RoleAssignment[] } | null;
    };

/**
 * Identidade da requisição, verificada no servidor (getClaims valida o JWT).
 * Memorizada por requisição com React cache(). Nunca lê sessão de localStorage.
 */
export const getViewer = cache(async (): Promise<Viewer> => {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { kind: "not_configured" };

  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || typeof sub !== "string") return { kind: "anonymous" };

  const [{ data: profile }, { data: staffRow }, { data: assignments }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, display_name, phone, neighborhood, citizen_status, status_reason, created_at").eq("id", sub).maybeSingle(),
    supabase.from("staff_members").select("status, job_title").eq("user_id", sub).maybeSingle(),
    supabase.from("staff_role_assignments").select("role_key, department_id, school_id").eq("user_id", sub).is("revoked_at", null),
  ]);

  const email = typeof data?.claims?.email === "string" ? data.claims.email : null;
  return {
    kind: "user",
    userId: sub,
    email,
    profile: (profile as Profile | null) ?? null,
    staff: staffRow
      ? {
          status: staffRow.status as StaffStatus,
          jobTitle: (staffRow.job_title as string | null) ?? null,
          assignments: (assignments ?? [])
            .filter((a) => (ROLES as readonly string[]).includes(a.role_key as string))
            .map((a) => ({ role: a.role_key as Role, departmentId: (a.department_id as string | null) ?? null, schoolId: (a.school_id as string | null) ?? null })),
        }
      : null,
  };
});

export function displayName(viewer: Extract<Viewer, { kind: "user" }>): string {
  const p = viewer.profile;
  return p?.display_name?.trim() || p?.full_name?.trim() || viewer.email?.split("@")[0] || "Sua conta";
}
