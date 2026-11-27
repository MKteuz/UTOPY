import "server-only";
import { cache } from "react";
import { runList, runOne } from "./query";

export type NoticeRow = { id: string; title: string; summary: string | null; body: string; topic: string; published_at: string; source_reference: string | null; corrected_at: string | null; correction_note: string | null };
export type WorkRow = {
  id: string; title: string; description: string; status: string; location_text: string | null; location_precision: string;
  latitude: number | null; longitude: number | null; progress_percent: number | null; progress_criteria: string | null; progress_source: string | null;
  started_on: string | null; expected_end_on: string | null; source_reference: string; updated_at: string; budget_reference: string | null;
  category: string; reference_value: number | null; contracted_value: number | null; value_source: string | null;
  process_reference: string | null; info_date: string | null; status_note: string | null;
};
const WORK_COLUMNS = "id, title, description, status, location_text, location_precision, latitude, longitude, progress_percent, progress_criteria, progress_source, started_on, expected_end_on, source_reference, updated_at, budget_reference, category, reference_value, contracted_value, value_source, process_reference, info_date, status_note";
export type DocumentRow = { id: string; title: string; doc_type: string; origin: string; reference_date: string | null; storage_bucket: string | null; storage_path: string | null; external_url: string | null; updated_at: string };
export type SchoolRow = { id: string; name: string; stages: string[]; address: string | null; public_phone: string | null; public_email: string | null; inep_code: string | null; source_reference: string; latitude: number | null; longitude: number | null };
export type CalendarRow = { id: string; title: string; kind: string; starts_on: string; ends_on: string; notes: string | null; source_reference: string; school_id: string | null };
export type EducationPostRow = { id: string; kind: string; title: string; body: string; source_reference: string; published_at: string | null; updated_at: string };
export type PublicInfoRow = { id: string; domain: string; title: string; body: string; source_reference: string; verified_at: string | null; updated_at: string };
export type DataSourceRow = { id: string; name: string; institution: string; method: string; status: string; update_frequency: string | null; last_success_at: string | null };
export type ProposalRow = {
  id: string; title: string; problem: string; proposal: string; beneficiaries: string | null; neighborhood: string | null; status: string;
  official_response: string | null; support_count: number; comment_count: number; created_at: string; topic_id: string; topic_name: string; author_id: string; author_name: string;
};
export type CategoryRow = { id: string; kind: string; name: string; description: string | null; accepts_attachments: boolean; accepts_location: boolean };

export const getInstitutionalSettings = cache(() =>
  runOne<{ channel_authorized: boolean; authorization_reference: string | null; municipality_name: string; municipality_state: string; citizen_requires_approval: boolean }>(
    (db) => db.from("institutional_settings").select("channel_authorized, authorization_reference, municipality_name, municipality_state, citizen_requires_approval").maybeSingle(),
  ),
);

export const listPublishedNotices = (limit = 20, topic?: string) =>
  runList<NoticeRow>((db) => {
    let q = db.from("notices").select("id, title, summary, body, topic, published_at, source_reference, corrected_at, correction_note").eq("status", "published");
    if (topic) q = q.eq("topic", topic);
    return q.order("published_at", { ascending: false }).limit(limit);
  });

export const getPublishedNotice = (id: string) =>
  runOne<NoticeRow>((db) => db.from("notices").select("id, title, summary, body, topic, published_at, source_reference, corrected_at, correction_note").eq("id", id).eq("status", "published").maybeSingle());

export const listPublishedWorks = (status?: string) =>
  runList<WorkRow>((db) => {
    let q = db.from("works").select(WORK_COLUMNS).eq("publication_status", "published");
    if (status) q = q.eq("status", status);
    return q.order("info_date", { ascending: false, nullsFirst: false }).order("updated_at", { ascending: false }).limit(60);
  });

export const getPublishedWork = (id: string) =>
  runOne<WorkRow & { work_updates: { id: string; title: string; body: string; occurred_on: string; source_reference: string }[]; work_links: { id: string; title: string; url: string; kind: string; position: number }[] }>((db) =>
    db.from("works").select(`${WORK_COLUMNS}, work_updates(id, title, body, occurred_on, source_reference, publication_status), work_links(id, title, url, kind, position)`)
      .eq("id", id).eq("publication_status", "published").eq("work_updates.publication_status", "published").maybeSingle());

export const listPublicDocuments = () =>
  runList<DocumentRow>((db) => db.from("documents").select("id, title, doc_type, origin, reference_date, storage_bucket, storage_path, external_url, updated_at")
    .eq("visibility", "public").eq("publication_status", "published").is("replaced_by", null).order("reference_date", { ascending: false, nullsFirst: false }).limit(100));

export const listPublicSchools = () =>
  runList<SchoolRow>((db) => db.from("schools").select("id, name, stages, address, public_phone, public_email, inep_code, source_reference, latitude, longitude").eq("is_public", true).order("name"));

export const listSchoolCalendar = () =>
  runList<CalendarRow>((db) => db.from("school_calendar_events").select("id, title, kind, starts_on, ends_on, notes, source_reference, school_id")
    .eq("publication_status", "published").gte("ends_on", new Date(Date.now() - 86400000 * 30).toISOString().slice(0, 10)).order("starts_on").limit(60));

export const listEducationPosts = (kind?: string) =>
  runList<EducationPostRow>((db) => {
    let q = db.from("education_posts").select("id, kind, title, body, source_reference, published_at, updated_at").eq("publication_status", "published");
    if (kind) q = q.eq("kind", kind);
    return q.order("published_at", { ascending: false }).limit(40);
  });

export const listPublicInfo = (domain: "health" | "transport" | "services") =>
  runList<PublicInfoRow>((db) => db.from("public_info_entries").select("id, domain, title, body, source_reference, verified_at, updated_at").eq("domain", domain).eq("publication_status", "published").order("title"));

export const listDataSources = () =>
  runList<DataSourceRow>((db) => db.from("data_sources").select("id, name, institution, method, status, update_frequency, last_success_at").order("name"));

export const listActiveCategories = (kind?: string) =>
  runList<CategoryRow>((db) => {
    let q = db.from("service_categories").select("id, kind, name, description, accepts_attachments, accepts_location").eq("is_active", true);
    if (kind) q = q.eq("kind", kind);
    return q.order("name");
  });

export const listActiveSchedulableServices = () =>
  runList<{ id: string; name: string; description: string | null; requirements: string | null; cancellation_min_hours: number | null }>((db) =>
    db.from("schedulable_services").select("id, name, description, requirements, cancellation_min_hours").eq("is_active", true).order("name"));

export const listPublicProposals = (opts: { topic?: string; sort?: "recent" | "supports"; page?: number; pageSize?: number; lookahead?: boolean } = {}) => {
  const pageSize = opts.pageSize ?? 10;
  const from = ((opts.page ?? 1) - 1) * pageSize;
  return runList<ProposalRow>((db) => {
    let q = db.from("public_proposals").select("*");
    if (opts.topic) q = q.eq("topic_id", opts.topic);
    q = opts.sort === "supports" ? q.order("support_count", { ascending: false }) : q.order("created_at", { ascending: false });
    // lookahead: lê 1 item além da página só para saber se existe próxima.
    return q.range(from, from + pageSize - (opts.lookahead ? 0 : 1));
  });
};

export const listProposalTopics = () => runList<{ id: string; name: string }>((db) => db.from("proposal_topics").select("id, name").eq("is_active", true).order("name"));

export const listPublishedPolls = () =>
  runList<{ id: string; title: string; description: string | null; opens_at: string | null; closes_at: string | null; results_public: boolean; poll_options: { id: string; label: string; position: number }[] }>((db) =>
    db.from("polls").select("id, title, description, opens_at, closes_at, results_public, poll_options(id, label, position)").eq("status", "published").order("created_at", { ascending: false }));
