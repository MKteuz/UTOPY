import { type NextRequest, NextResponse } from "next/server";
import { REQUEST_KIND_LABEL, REQUEST_STATUS_LABEL, type RequestKind, type RequestStatus } from "@/domain/requests";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getViewer } from "@/server/auth/session";
import { hasAnyPermission } from "@/domain/permissions";
import { loadRequestReport } from "@/server/repositories/reports";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** CSV agregado (sem dados pessoais). Exige reports.export e registra a exportação na auditoria. */
export async function GET(request: NextRequest) {
  const viewer = await getViewer();
  if (viewer.kind !== "user" || viewer.staff?.status !== "active" || !hasAnyPermission(viewer.staff.assignments, "reports.export")) {
    return new NextResponse("Sem permissão.", { status: 403 });
  }
  const from = request.nextUrl.searchParams.get("de") ?? undefined;
  const to = request.nextUrl.searchParams.get("ate") ?? undefined;
  if ((from && !DATE.test(from)) || (to && !DATE.test(to))) return new NextResponse("Período inválido.", { status: 400 });
  const db = await createSupabaseServerClient();
  if (!db) return new NextResponse("Banco não configurado.", { status: 503 });
  const report = await loadRequestReport(from, to);
  if (report.state === "error" || report.state === "not_configured") return new NextResponse("Falha ao gerar relatório.", { status: 500 });
  const { error } = await db.rpc("log_report_export", { p_report: "requests_by_status", p_filters: { from: from ?? null, to: to ?? null } });
  if (error) return new NextResponse("Não foi possível registrar a exportação.", { status: 403 });

  const rows = report.state === "ok" ? report.data : [];
  const counts = new Map<string, number>();
  rows.forEach((r) => {
    const k = [r.departments?.name ?? "Sem departamento", REQUEST_KIND_LABEL[r.kind as RequestKind], REQUEST_STATUS_LABEL[r.status as RequestStatus]].join("\u0000");
    counts.set(k, (counts.get(k) ?? 0) + 1);
  });
  const esc = (v: string) => `"${v.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
  const lines = [
    `# Utopy — solicitações por departamento, tipo e situação. Período: ${from ?? "início"} a ${to ?? "hoje"}. Escopo: permissões do usuário. Gerado em ${new Date().toISOString()}.`,
    "departamento;tipo;situacao;quantidade",
    ...[...counts.entries()].map(([k, n]) => [...k.split("\u0000").map(esc), String(n)].join(";")),
  ];
  return new NextResponse("﻿" + lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="utopy-solicitacoes-${from ?? "inicio"}-${to ?? "hoje"}.csv"`, "Cache-Control": "no-store" },
  });
}
