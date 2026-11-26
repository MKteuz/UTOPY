import Link from "next/link";
import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatRelative } from "@/lib/formatting";
import { markNotificationsReadAction } from "@/server/actions/citizen";
import { requireCitizen } from "@/server/auth/guards";
import { listMyNotifications } from "@/server/repositories/citizen";

export default async function NotificationsPage() {
  const guard = await requireCitizen("/cidadao/avisos");
  if (!guard.ok) return null;
  const items = await listMyNotifications(100);
  const hasUnread = items.state === "ok" && items.data.some((n) => !n.read_at);
  return (
    <>
      <PageIntro title="Avisos" description="Atualizações dos seus protocolos, agendamentos e comunicados."
        actions={hasUnread ? <form action={markNotificationsReadAction}><SubmitButton variant="secondary" size="sm">Marcar todos como lidos</SubmitButton></form> : undefined} />
      <Panel>
        <DataView result={items} empty="Nenhum aviso por enquanto. Você será avisado quando houver mudanças nas suas solicitações.">
          {(rows) => (
            <ul className="action-list">
              {rows.map((n) => (
                <li key={n.id} className="row-between" style={{ padding: "6px 4px", borderRadius: 14, background: n.read_at ? undefined : "var(--accent-soft)" }}>
                  <span className="stack-sm" style={{ gap: 2, padding: "6px 10px" }}>
                    <span className="row">{!n.read_at && <Tag tone="accent">Novo</Tag>}<strong className="text-sm">{n.title}</strong></span>
                    {n.body && <span className="text-sm">{n.body}</span>}
                    <span className="text-xs muted">{formatRelative(n.created_at)}</span>
                  </span>
                  <span className="row">
                    {n.link_path && <Link className="btn btn-outline btn-sm" href={n.link_path}>Abrir</Link>}
                    {!n.read_at && <form action={markNotificationsReadAction}><input type="hidden" name="id" value={n.id} /><SubmitButton variant="quiet" size="sm">Marcar como lido</SubmitButton></form>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DataView>
      </Panel>
    </>
  );
}
