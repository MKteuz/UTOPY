import { PortalShell } from "@/components/layouts/portal-shell";
import { SetupPending } from "@/components/layouts/setup-pending";
import { STAFF_NAV } from "@/config/navigation";
import { ROLE_DEFINITIONS, hasAnyPermission } from "@/domain/permissions";
import { initials } from "@/lib/formatting";
import { requireStaff } from "@/server/auth/guards";
import { displayName } from "@/server/auth/session";
import { signOutAction } from "@/server/actions/auth";

export default async function ManagementLayout({ children }: { children: React.ReactNode }) {
  const guard = await requireStaff("/gestao");
  if (!guard.ok) return <SetupPending portal="gestão" />;
  const { viewer } = guard;
  const assignments = viewer.staff!.assignments;
  // Menu reflete as permissões; a proteção real está em cada página/ação e no banco.
  const nav = STAFF_NAV.filter((n) => !n.permission || hasAnyPermission(assignments, n.permission));
  const name = displayName(viewer);
  const roleLabel = assignments[0] ? ROLE_DEFINITIONS[assignments[0].role].label : "Sem papel atribuído";
  return (
    <PortalShell context="Gestão municipal" homeHref="/gestao" nav={nav}
      user={{ name, detail: viewer.staff?.jobTitle ?? roleLabel, initials: initials(name) }} unread={null} signOut={signOutAction}>
      {children}
    </PortalShell>
  );
}
