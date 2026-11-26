import { PortalShell } from "@/components/layouts/portal-shell";
import { AccountStatusNotice, SetupPending } from "@/components/layouts/setup-pending";
import { CITIZEN_BOTTOM_NAV, CITIZEN_NAV } from "@/config/navigation";
import { initials } from "@/lib/formatting";
import { requireCitizen } from "@/server/auth/guards";
import { displayName } from "@/server/auth/session";
import { signOutAction } from "@/server/actions/auth";
import { countUnreadNotifications } from "@/server/repositories/citizen";

export default async function CitizenLayout({ children }: { children: React.ReactNode }) {
  const guard = await requireCitizen("/cidadao");
  if (!guard.ok) return guard.reason === "not_configured" ? <SetupPending portal="cidadão" /> : <AccountStatusNotice reason={guard.reason} />;
  const { viewer } = guard;
  const unread = await countUnreadNotifications();
  const name = displayName(viewer);
  return (
    <PortalShell
      context="Portal do cidadão"
      homeHref="/cidadao"
      nav={CITIZEN_NAV.map((n) => ({ ...n, badge: n.href === "/cidadao/avisos" && unread.state === "ok" ? unread.data : undefined }))}
      bottomNav={CITIZEN_BOTTOM_NAV}
      user={{ name, detail: viewer.email ?? "Conta de cidadão", initials: initials(name) }}
      unread={unread.state === "ok" ? unread.data : null}
      signOut={signOutAction}
    >
      {children}
    </PortalShell>
  );
}
