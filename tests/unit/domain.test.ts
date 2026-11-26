import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLE_DEFINITIONS, ROLES, hasAnyPermission, hasPermission } from "@/domain/permissions";
import { REQUEST_STATUSES, canTransition, nextStatuses, requiresReason } from "@/domain/requests";

const migrations = readdirSync(join(import.meta.dirname, "../../supabase/migrations")).sort()
  .map((f) => readFileSync(join(import.meta.dirname, "../../supabase/migrations", f), "utf8")).join("\n");

describe("catálogo de permissões", () => {
  it("todo papel do TypeScript existe na migration com as mesmas permissões", () => {
    for (const role of ROLES) {
      expect(migrations).toContain(`('${role}', '${ROLE_DEFINITIONS[role].label}', '${ROLE_DEFINITIONS[role].scope}')`);
      for (const p of ROLE_DEFINITIONS[role].permissions) expect(migrations).toContain(`('${role}', '${p}')`);
    }
    for (const p of PERMISSIONS) expect(migrations).toContain(`('${p}', '${p}')`);
  });

  it("papéis de escola não recebem permissões administrativas", () => {
    for (const p of ["staff.manage", "permissions.manage", "audit.read", "settings.manage"] as const) {
      expect(ROLE_DEFINITIONS.school_director.permissions).not.toContain(p);
      expect(ROLE_DEFINITIONS.school_coordinator.permissions).not.toContain(p);
    }
  });

  it("auditoria lê, mas não opera", () => {
    expect(ROLE_DEFINITIONS.auditor.permissions).toEqual(["audit.read", "reports.read"]);
  });

  it("escopo de departamento não vaza para outro departamento", () => {
    const a = [{ role: "service_desk" as const, departmentId: "dep-a", schoolId: null }];
    expect(hasPermission(a, "requests.read", { departmentId: "dep-a" })).toBe(true);
    expect(hasPermission(a, "requests.read", { departmentId: "dep-b" })).toBe(false);
    expect(hasPermission(a, "requests.read", { departmentId: null })).toBe(false);
    expect(hasAnyPermission(a, "requests.read")).toBe(true);
    expect(hasAnyPermission(a, "staff.manage")).toBe(false);
  });

  it("papel global vale em qualquer escopo", () => {
    expect(hasPermission([{ role: "admin", departmentId: null, schoolId: null }], "settings.manage", { departmentId: "x" })).toBe(true);
  });
});

describe("ciclo de estados da solicitação", () => {
  it("cidadão só envia, cancela e responde complemento", () => {
    const citizenMoves = REQUEST_STATUSES.flatMap((from) => nextStatuses(from, "citizen").map((to) => `${from}>${to}`));
    expect(citizenMoves.sort()).toEqual(["draft>cancelled", "draft>submitted", "resolved>closed", "submitted>cancelled", "waiting_citizen>cancelled", "waiting_citizen>in_progress"].sort());
  });
  it("estados finais não têm saída", () => {
    for (const s of ["closed", "rejected", "cancelled"] as const) {
      expect(nextStatuses(s, "staff")).toEqual([]);
      expect(nextStatuses(s, "citizen")).toEqual([]);
    }
  });
  it("servidor não pula a triagem", () => {
    expect(canTransition("submitted", "resolved", "staff")).toBe(false);
    expect(canTransition("submitted", "in_progress", "staff")).toBe(false);
  });
  it("recusa, cancelamento e pedido de complemento exigem justificativa", () => {
    expect(requiresReason("rejected")).toBe(true);
    expect(requiresReason("waiting_citizen")).toBe(true);
    expect(requiresReason("resolved")).toBe(false);
  });
});
