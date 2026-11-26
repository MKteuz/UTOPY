import "server-only";
import { runList, runOne } from "./query";
import type { ProposalRow } from "./public-content";

export type CommentRow = { id: string; parent_id: string | null; author_id: string; body: string; created_at: string; edited_at: string | null };

export const getPublicProposal = (id: string) => runOne<ProposalRow>((db) => db.from("public_proposals").select("*").eq("id", id).maybeSingle());
export const listProposalComments = (id: string) =>
  runList<CommentRow>((db) => db.from("proposal_comments").select("id, parent_id, author_id, body, created_at, edited_at").eq("proposal_id", id).is("deleted_at", null).eq("is_hidden", false).order("created_at"));
export const authorNames = async (ids: string[]) => {
  const unique = [...new Set(ids)];
  const res = await Promise.all(unique.map((id) => runOne<string>((db) => db.rpc("author_display_name", { p_user: id }))));
  return new Map(unique.map((id, i) => [id, res[i]!.state === "ok" ? (res[i] as { data: string }).data : "Cidadão"]));
};
