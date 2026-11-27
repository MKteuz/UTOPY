import Link from "next/link";
import { z } from "zod";
import { PageIntro, Panel } from "@/components/data-display";
import { DataView, StateMessage } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { APPOINTMENT_STATUS_LABEL, type AppointmentStatus } from "@/domain/status";
import { formatDateTime, formatLongDate, formatTime } from "@/lib/formatting";
import { bookAppointmentAction, cancelAppointmentAction } from "@/server/actions/citizen";
import { requireCitizen } from "@/server/auth/guards";
import { listMyAppointments, listOpenSlots } from "@/server/repositories/citizen";
import { listActiveSchedulableServices } from "@/server/repositories/public-content";

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ servico?: string }> }) {
  const guard = await requireCitizen("/cidadao/agendamentos");
  if (!guard.ok) return null;
  const sp = await searchParams;
  const services = await listActiveSchedulableServices();
  const selected = services.state === "ok" ? services.data.find((s) => s.id === sp.servico) ?? services.data[0] : undefined;
  const [slots, mine] = await Promise.all([
    selected && z.uuid().safeParse(selected.id).success ? listOpenSlots(selected.id) : Promise.resolve(null),
    listMyAppointments(guard.viewer.userId),
  ]);
  const byDay = new Map<string, NonNullable<typeof slots> extends { state: "ok"; data: infer D } ? D : never>();
  if (slots?.state === "ok") for (const s of slots.data) {
    const key = formatLongDate(s.starts_at);
    byDay.set(key, [...(byDay.get(key) ?? []), s] as never);
  }

  return (
    <>
      <PageIntro title="Agendamentos" description="Somente serviços e horários configurados pela equipe responsável. Nenhum horário é estimado ou inventado." />
      <div className="grid-2">
        <Panel title="Agendar">
          {services.state !== "ok" ? (
            <StateMessage kind={services.state === "empty" ? "unavailable" : services.state} title={services.state === "empty" ? "Agendamento indisponível no momento" : undefined}>
              {services.state === "empty" ? "Nenhum serviço teve a agenda configurada até agora. Quando houver, os horários disponíveis aparecerão aqui." : undefined}
            </StateMessage>
          ) : (
            <div className="stack">
              <nav className="segmented" aria-label="Serviço">
                {services.data.map((s) => (<Link key={s.id} href={`/cidadao/agendamentos?servico=${s.id}`} aria-current={selected?.id === s.id ? "page" : undefined}>{s.name}</Link>))}
              </nav>
              {selected?.requirements && <p className="text-sm"><strong>Requisitos:</strong> {selected.requirements}</p>}
              <p className="text-xs muted">{selected?.cancellation_min_hours != null ? `Cancelamento até ${selected.cancellation_min_hours} h antes.` : "Regras de cancelamento ainda não definidas para este serviço."}</p>
              {slots && (
                <DataView result={slots} empty="Não há horários abertos para este serviço no momento.">
                  {() => (
                    <div className="stack">
                      {[...byDay.entries()].map(([day, list]) => (
                        <section key={day} aria-label={day} className="stack-sm">
                          <h3 className="text-sm" style={{ textTransform: "capitalize" }}>{day}</h3>
                          <div className="row">
                            {(list as { id: string; starts_at: string; service_units: { name: string } | null }[]).map((s) => (
                              <ActionForm key={s.id} action={bookAppointmentAction} className="row">
                                <input type="hidden" name="slotId" value={s.id} />
                                <SubmitButton variant="outline" size="sm" pendingLabel="Reservando…">{formatTime(s.starts_at)} · {s.service_units?.name}</SubmitButton>
                              </ActionForm>
                            ))}
                          </div>
                        </section>
                      ))}
                    </div>
                  )}
                </DataView>
              )}
            </div>
          )}
        </Panel>
        <Panel title="Meus agendamentos">
          <DataView result={mine} empty="Você não tem agendamentos.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((a) => {
                  const future = a.appointment_slots && new Date(a.appointment_slots.starts_at) > new Date();
                  return (
                    <li key={a.id} className="stack-sm">
                      <span className="row-between"><strong className="text-sm">{a.appointment_slots?.schedulable_services?.name}</strong><Tag tone={a.status === "booked" ? "success" : "neutral"}>{APPOINTMENT_STATUS_LABEL[a.status as AppointmentStatus]}</Tag></span>
                      <span className="text-sm muted">{a.appointment_slots ? formatDateTime(a.appointment_slots.starts_at) : ""} · {a.appointment_slots?.service_units?.name}</span>
                      {a.status === "booked" && future && (
                        <ActionForm action={cancelAppointmentAction} className="row">
                          <input type="hidden" name="appointmentId" value={a.id} />
                          <SubmitButton variant="quiet" size="sm" pendingLabel="Cancelando…">Cancelar</SubmitButton>
                          <Link className="btn btn-quiet btn-sm" href={`/cidadao/agendamentos?servico=${a.appointment_slots?.schedulable_services?.id}`}>Escolher outro horário</Link>
                        </ActionForm>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </DataView>
        </Panel>
      </div>
    </>
  );
}
