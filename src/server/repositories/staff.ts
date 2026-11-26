import "server-only";
import { runCount, runList, runOne } from "./query";
import type { RequestKind, RequestStatus, LocationPrecision } from "@/domain/requests";

export type QueueRow = {
  id: string; protocol_number: string | null; kind: RequestKind; status: RequestStatus; priority: string; title: string;
  submitted_at: string | null; updated_at: string; department_id: string | null; assigned_to: string | null;
  service_categories: { name: string } | null; departments: { name: string } | null;
};

export type QueueFilters = { status?: string; kind?: string; department?: string; priority?: string; assigned?: string; q?: string; sort?: string; dir?: "asc" | "desc"; page?: number; pageSize?: number };

const SORTABLE = new Set(["submitted_at", "updated_at", "priority", "status", "protocol_number"]);
const uuidRe = /^[0-9a-f-]{36}$/i;

export async function listQueue(f: QueueFilters, me?: string) {
  const pageSize = f.pageSize ?? 20;
  const from = ((f.page ?? 1) - 1) * pageSize;
  let total = 0;
  const rows = await runList<QueueRow>((db) => {
    let q = db.from("service_requests").select("id, protocol_number, kind, status, priority, title, submitted_at, updated_at, department_id, assigned_to, service_categories(name), departments(name)", { count: "exact" }).neq("status", "draft");
    if (f.status === "abertas") q = q.not("status", "in", "(closed,rejected,cancelled)");
    else if (f.status) q = q.eq("status", f.status);
    if (f.kind) q = q.eq("kind", f.kind);
    if (f.department && uuidRe.test(f.department)) q = q.eq("department_id", f.department);
    if (f.priority) q = q.eq("priority", f.priority);
    if (f.assigned === "eu" && me) q = q.eq("assigned_to", me);
    if (f.assigned === "ninguem") q = q.is("assigned_to", null);
    if (f.q) {
      const term = f.q.replace(/[%,()]/g, " ").trim().slice(0, 60);
      if (term) q = q.or(`protocol_number.ilike.%${term}%,title.ilike.%${term}%`);
    }
    const sort = f.sort && SORTABLE.has(f.sort) ? f.sort : "submitted_at";
    return q.order(sort, { ascending: f.dir === "asc", nullsFirst: false }).range(from, from + pageSize - 1).then((r) => {
      total = r.count ?? 0;
      return r as unknown as { data: QueueRow[] | null; error: { message: string } | null };
    });
  });
  return { rows, total, pageSize };
}

export type StaffRequestDetail = QueueRow & {
  description: string; location_precision: LocationPrecision; location_text: string | null; school_id: string | null; citizen_id: string; public_visibility: boolean;
  service_request_events: { id: number; event_type: string; from_status: RequestStatus | null; to_status: RequestStatus | null; reason: string | null; created_at: string; visible_to_citizen: boolean; actor_id: string | null }[];
  service_request_messages: { id: string; author_role: string; body: string; created_at: string }[];
  service_request_internal_notes: { id: string; body: string; created_at: string; author_id: string }[];
  service_request_attachments: { id: string; original_name: string; mime_type: string; size_bytes: number; storage_path: string }[];
};

export const getStaffRequest = (id: string) =>
  runOne<StaffRequestDetail>((db) => db.from("service_requests")
    .select("id, protocol_number, kind, status, priority, title, description, submitted_at, updated_at, department_id, assigned_to, school_id, citizen_id, public_visibility, location_precision, location_text, service_categories(name), departments(name), service_request_events(id, event_type, from_status, to_status, reason, created_at, visible_to_citizen, actor_id), service_request_messages(id, author_role, body, created_at), service_request_internal_notes(id, body, created_at, author_id), service_request_attachments(id, original_name, mime_type, size_bytes, storage_path)")
    .eq("id", id).maybeSingle() as unknown as PromiseLike<{ data: StaffRequestDetail | null; error: { message: string } | null }>);

export const listDepartments = () => runList<{ id: string; name: string; slug: string; kind: string; is_active: boolean; public_contact: string | null }>((db) => db.from("departments").select("id, name, slug, kind, is_active, public_contact").order("name"));
export const listAllSchools = () => runList<{ id: string; name: string; department_id: string; is_public: boolean; inep_code: string | null; source_reference: string }>((db) => db.from("schools").select("id, name, department_id, is_public, inep_code, source_reference").order("name"));
export const listAllCategories = () => runList<{ id: string; kind: string; name: string; is_active: boolean; default_department_id: string | null; departments: { name: string } | null }>((db) => db.from("service_categories").select("id, kind, name, is_active, default_department_id, departments(name)").order("kind").order("name") as never);

export const countRequests = (filter: (q: ReturnType<typeof baseCount>) => ReturnType<typeof baseCount>) => runCount((db) => filter(baseCount(db)));
function baseCount(db: Parameters<Parameters<typeof runCount>[0]>[0]) {
  return db.from("service_requests").select("id", { count: "exact", head: true }).neq("status", "draft");
}

export const listStaffMembers = () =>
  runList<{ user_id: string; status: string; job_title: string | null; invited_at: string; activated_at: string | null; status_reason: string | null }>((db) =>
    db.from("staff_members").select("user_id, status, job_title, invited_at, activated_at, status_reason").order("invited_at", { ascending: false }));

export const listAssignments = () =>
  runList<{ id: string; user_id: string; role_key: string; department_id: string | null; school_id: string | null; granted_at: string }>((db) =>
    db.from("staff_role_assignments").select("id, user_id, role_key, department_id, school_id, granted_at").is("revoked_at", null).order("granted_at", { ascending: false }));

export const listAudit = (opts: { resource?: string; page?: number }) => {
  const size = 50;
  const from = ((opts.page ?? 1) - 1) * size;
  return runList<{ id: number; occurred_at: string; actor_id: string | null; action: string; resource_type: string; resource_id: string | null; context: Record<string, unknown> }>((db) => {
    let q = db.from("audit_log").select("id, occurred_at, actor_id, action, resource_type, resource_id, context");
    if (opts.resource) q = q.eq("resource_type", opts.resource);
    return q.order("occurred_at", { ascending: false }).range(from, from + size);
  });
};
