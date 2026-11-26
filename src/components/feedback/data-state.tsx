import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import type { DataState } from "@/domain/status";

const COPY: Record<Exclude<DataState<unknown>["state"], "ok">, { icon: IconName; title: string }> = {
  empty: { icon: "inbox", title: "Sem registros" },
  not_configured: { icon: "plug", title: "Não integrado" },
  unavailable: { icon: "info", title: "Indisponível" },
  error: { icon: "alert", title: "Não foi possível carregar" },
};

/**
 * Estados distintos — nunca convertidos em números ou conteúdo fictício:
 *  empty (consulta válida, nada cadastrado) · not_configured (fonte não conectada)
 *  unavailable (informação não pode ser oferecida) · error (consulta falhou).
 */
export function StateMessage({ kind, title, children, action, compact }: {
  kind: Exclude<DataState<unknown>["state"], "ok">; title?: string; children?: ReactNode; action?: ReactNode; compact?: boolean;
}) {
  const c = COPY[kind];
  return (
    <div className={`state${compact ? " state-compact" : ""}`} data-kind={kind} role={kind === "error" ? "alert" : undefined}>
      <span className="state-icon"><Icon name={c.icon} /></span>
      <h3>{title ?? c.title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

const DEFAULT_TEXT = {
  empty: "Ainda não há itens publicados aqui.",
  not_configured: "A fonte de dados deste módulo ainda não foi conectada. Nada é exibido até que exista informação verificada.",
  unavailable: "Esta informação não pode ser oferecida no momento.",
} as const;

/** Renderiza `children(data)` quando há dados; caso contrário, o estado correspondente. */
export function DataView<T>({ result, children, empty, notConfigured, emptyAction, compact }: {
  result: DataState<T>;
  children: (data: T) => ReactNode;
  empty?: ReactNode;
  notConfigured?: ReactNode;
  emptyAction?: ReactNode;
  compact?: boolean;
}) {
  switch (result.state) {
    case "ok":
      return <>{children(result.data)}</>;
    case "empty":
      return <StateMessage kind="empty" action={emptyAction} compact={compact}>{empty ?? DEFAULT_TEXT.empty}</StateMessage>;
    case "not_configured":
      return <StateMessage kind="not_configured" compact={compact}>{notConfigured ?? DEFAULT_TEXT.not_configured}</StateMessage>;
    case "unavailable":
      return <StateMessage kind="unavailable" compact={compact}>{result.reason ?? DEFAULT_TEXT.unavailable}</StateMessage>;
    case "error":
      return <StateMessage kind="error" compact={compact}>{result.message}</StateMessage>;
  }
}

export function stateLabel(result: DataState<unknown>, count?: (d: never) => number): { text: string; tone: "neutral" | "success" | "warning" | "danger" | "info" } {
  switch (result.state) {
    case "ok": {
      const n = count ? count(result.data as never) : Array.isArray(result.data) ? result.data.length : 1;
      return { text: `${n} ${n === 1 ? "publicado" : "publicados"}`, tone: "success" };
    }
    case "empty": return { text: "Sem registros", tone: "neutral" };
    case "not_configured": return { text: "Não integrado", tone: "warning" };
    case "unavailable": return { text: "Indisponível", tone: "neutral" };
    case "error": return { text: "Erro", tone: "danger" };
  }
}
