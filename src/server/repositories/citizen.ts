import "server-only";
import { runCount, runList, runOne } from "./query";
import type { RequestKind, RequestStatus, LocationPrecision } from "@/domain/requests";

export type MyRequestRow = { id: string; protocol_number: string | null; kind: RequestKind; status: RequestStatus; title: string; created_at: string; submitted_at: string | null; updated_at: string; service_categories: { name: string } | null };
export type RequestDetail = MyRequestRow & {
  description: string; location_precision: LocationPrecision; location_text: string | null; public_visibility: boolean; closed_at: string | null;
  service_request_events: { id: number; event_type: string; from_status: RequestStatus | null; to_status: RequestStatus | null; reason: string | null; created_at: string }[];
  service_request_messages: { id: string; author_role: "citizen" | "staff"; body: string; created_at: string }[];
  service_request_attachments: { id: string; original_name: string; mime_type: string; size_bytes: number; storage_path: string; created_at: string }[];
};

export const countUnreadNotifications = () => runCount((db) => db.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null));

export const listMyRequests = (userId: string, opts: { status?: string; kind?: string; limit?: number } = {}) =>
  runList<MyRequestRow>((db) => {
    let q = db.from("service_requests").select("id, protocol_number, kind, status, title, created_at, submitted_at, updated_at, service_categories(name)").eq("citizen_id", userId);
    if (opts.status === "abertas") q = q.not("status", "in", "(closed,rejected,cancelled,draft)");
    else if (opts.status === "rascunhos") q = q.eq("status", "draft");
    else if (opts.status === "encerradas") q = q.in("status", ["closed", "rejected", "cancelled"]);
    if (opts.kind) q = q.eq("kind", opts.kind);
    return q.order("updated_at", { ascending: false }).limit(opts.limit ?? 50) as unknown as PromiseLike<{ data: MyRequestRow[] | null; error: { message: string } | null }>;
  });

export const getMyRequest = (userId: string, id: string) =>
  runOne<RequestDetail>((db) =>
    db.from("service_requests")
      .select("id, protocol_number, kind, status, title, description, created_at, submitted_at, updated_at, closed_at, location_precision, location_text, public_visibility, service_categories(name), service_request_events(id, event_type, from_status, to_status, reason, created_at), service_request_messages(id, author_role, body, created_at), service_request_attachments(id, original_name, mime_type, size_bytes, storage_path, created_at)")
      .eq("id", id).eq("citizen_id", userId)
      .eq("service_request_events.visible_to_citizen", true).eq("service_request_attachments.internal_only", false)
      .maybeSingle() as unknown as PromiseLike<{ data: RequestDetail | null; error: { message: string } | null }>);

export const listMyNotifications = (limit = 50) =>
  runList<{ id: string; kind: string; title: string; body: string | null; link_path: string | null; read_at: string | null; created_at: string }>((db) =>
    db.from("notifications").select("id, kind, title, body, link_path, read_at, created_at").order("created_at", { ascending: false }).limit(limit));

export type AppointmentRow = { id: string; status: string; created_at: string; cancel_reason: string | null; appointment_slots: { id: string; starts_at: string; ends_at: string; schedulable_services: { id: string; name: string; cancellation_min_hours: number | null } | null; service_units: { name: string; address: string | null } | null } | null };
export const listMyAppointments = (userId: string) =>
  runList<AppointmentRow>((db) => db.from("appointments")
    .select("id, status, created_at, cancel_reason, appointment_slots(id, starts_at, ends_at, schedulable_services(id, name, cancellation_min_hours), service_units(name, address))")
    .eq("citizen_id", userId).order("created_at", { ascending: false }).limit(40) as unknown as PromiseLike<{ data: AppointmentRow[] | null; error: { message: string } | null }>);

export type SlotRow = { id: string; starts_at: string; ends_at: string; capacity: number; service_units: { name: string; address: string | null } | null };
export const listOpenSlots = (serviceId: string) =>
  runList<SlotRow>((db) => db.from("appointment_slots").select("id, starts_at, ends_at, capacity, service_units(name, address)")
    .eq("service_id", serviceId).eq("is_open", true).gt("starts_at", new Date().toISOString()).order("starts_at").limit(60) as unknown as PromiseLike<{ data: SlotRow[] | null; error: { message: string } | null }>);

export const listMyInformationRequests = (userId: string) =>
  runList<{ id: string; protocol_number: string; subject: string; status: string; created_at: string; answered_at: string | null; information_request_events: { id: number; event_type: string; to_status: string | null; body: string | null; created_at: string }[] }>((db) =>
    db.from("information_requests").select("id, protocol_number, subject, status, created_at, answered_at, information_request_events(id, event_type, to_status, body, created_at)").eq("requester_id", userId).order("created_at", { ascending: false }));

export const listMyOmbudsmanReports = (userId: string) =>
  runList<{ id: string; protocol_number: string; kind: string; subject: string; status: string; created_at: string }>((db) =>
    db.from("ombudsman_reports").select("id, protocol_number, kind, subject, status, created_at").eq("reporter_id", userId).order("created_at", { ascending: false }));

export const listMySupports = () => runList<{ proposal_id: string }>((db) => db.from("proposal_supports").select("proposal_id"));
export const listMyPollVotes = () => runList<{ poll_id: string; option_id: string }>((db) => db.from("poll_votes").select("poll_id, option_id"));

export const getNotificationPreferences = () =>
  runOne<{ email_requests: boolean; email_appointments: boolean; email_notices: boolean }>((db) =>
    db.from("notification_preferences").select("email_requests, email_appointments, email_notices").maybeSingle());

export const listSchoolsForRequests = () => runList<{ id: string; name: string }>((db) => db.from("schools").select("id, name").eq("is_public", true).order("name"));
