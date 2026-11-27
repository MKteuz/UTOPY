import "server-only";
import { getViewer } from "./session";

/** Estado de participação do visitante em páginas públicas (sem redirecionar). */
export async function getParticipant(): Promise<{ state: "anonymous" | "citizen" | "unavailable"; userId: string | null }> {
  const v = await getViewer();
  if (v.kind !== "user") return { state: v.kind === "anonymous" ? "anonymous" : "unavailable", userId: null };
  const status = v.profile?.citizen_status ?? "active";
  return { state: status === "active" ? "citizen" : "unavailable", userId: v.userId };
}
