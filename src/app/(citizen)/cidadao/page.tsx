import Link from "next/link";
import { ActionRow, PageIntro, Panel, StatTile } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { Tag } from "@/components/ui/tag";
import { REQUEST_STATUS_LABEL, isOpenStatus } from "@/domain/requests";
import type { DataState } from "@/domain/status";
import { formatDateTime, formatRelative } from "@/lib/formatting";
import { REQUEST_STATUS_TONE } from "@/features/citizen/status";
import { requireCitizen } from "@/server/auth/guards";
import { displayName } from "@/server/auth/session";
import { listMyAppointments, listMyNotifications, listMyRequests } from "@/server/repositories/citizen";

export default async function CitizenHome({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const guard = await requireCitizen("/cidadao");
  if (!guard.ok) return null;
  const sp = await searchParams;
  const [requests, notifications, appointments] = await Promise.all([listMyRequests(guard.viewer.userId, { limit: 50 }), listMyNotifications(5), listMyAppointments(guard.viewer.userId)]);
  const open: DataState<number> = requests.state === "ok" ? { state: "ok", data: requests.data.filter((r) => isOpenStatus(r.status)).length } : requests.state === "empty" ? { state: "ok", data: 0 } : requests;
  const waiting: DataState<number> = requests.state === "ok" ? { state: "ok", data: requests.data.filter((r) => r.status === "waiting_citizen").length } : open;
  const upcoming = appointments.state === "ok" ? appointments.data.filter((a) => a.status === "booked" && a.appointment_slots && new Date(a.appointment_slots.starts_at) > new Date()) : [];
  const unread: DataState<number> = notifications.state === "ok" ? { state: "ok", data: notifications.data.filter((n) => !n.read_at).length } : notifications.state === "empty" ? { state: "ok", data: 0 } : notifications;
  const recent = requests.state === "ok" ? { state: "ok" as const, data: requests.data.slice(0, 5) } : requests;

  return (
    <>
      <PageIntro eyebrow="Visão geral" title={`Olá, ${displayName(guard.viewer).split(" ")[0]}`} description="Suas solicitações, avisos e agendamentos em um só lugar." />
      {sp.senha === "alterada" && <Alert tone="success" live>Senha alterada com sucesso.</Alert>}
      <div className="stats">
        <StatTile icon="inbox" label="Solicitações em aberto" result={open} href="/cidadao/protocolos?situacao=abertas" />
        <StatTile icon="alert" label="Aguardando sua resposta" result={waiting} href="/cidadao/protocolos?situacao=abertas" />
        <StatTile icon="bell" label="Avisos não lidos" result={unread} href="/cidadao/avisos" />
        <StatTile icon="calendar" label="Próximos agendamentos" result={appointments.state === "ok" || appointments.state === "empty" ? { state: "ok", data: upcoming.length } : appointments} href="/cidadao/agendamentos" />
      </div>
      <div className="grid-2">
        <Panel title="Solicitações recentes" actions={<Link className="btn btn-quiet btn-sm" href="/cidadao/protocolos">Ver todas</Link>}>
          <DataView result={recent} empty="Você ainda não abriu solicitações. Quando abrir, elas aparecem aqui com a situação atualizada."
            emptyAction={<Link className="btn btn-primary btn-sm" href="/cidadao/protocolos/novo">Abrir solicitação</Link>}>
            {(rows) => (
              <ul className="action-list">
                {rows.map((r) => (
                  <li key={r.id}>
                    <Link className="action-row" href={`/cidadao/protocolos/${r.id}`}>
                      <span className="icon-circle"><span className="text-xs" style={{ fontWeight: 700 }}>{r.kind === "urban_report" ? "PU" : r.kind === "school_infrastructure" ? "IE" : "SS"}</span></span>
                      <span><strong>{r.title}</strong><small>{r.protocol_number ?? "Rascunho"} · atualizado {formatRelative(r.updated_at)}</small></span>
                      <Tag tone={REQUEST_STATUS_TONE[r.status]}>{REQUEST_STATUS_LABEL[r.status]}</Tag>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </DataView>
        </Panel>
        <div className="stack" style={{ gap: 12 }}>
          <Panel title="Atalhos" tone="inverse">
            <ul className="action-list">
              <ActionRow href="/cidadao/protocolos/novo" icon="plus" title="Abrir solicitação" />
              <ActionRow href="/cidadao/problemas" icon="pin" title="Relatar problema urbano" />
              <ActionRow href="/cidadao/acesso-informacao" icon="scale" title="Pedir acesso à informação" />
              <ActionRow href="/cidadao/educacao" icon="school" title="Educação" />
              <ActionRow href="/servicos" icon="list" title="Catálogo de serviços" />
            </ul>
          </Panel>
          <Panel title="Próximos agendamentos">
            {upcoming.length ? (
              <ul className="divider-list">{upcoming.slice(0, 3).map((a) => (<li key={a.id}><strong className="text-sm">{a.appointment_slots?.schedulable_services?.name}</strong><p className="text-xs muted">{formatDateTime(a.appointment_slots!.starts_at)} · {a.appointment_slots?.service_units?.name}</p></li>))}</ul>
            ) : <p className="text-sm muted">Nenhum agendamento futuro.</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}
