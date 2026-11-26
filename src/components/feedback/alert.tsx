import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";

const ICON: Record<string, IconName> = { info: "info", success: "check", warning: "alert", danger: "alert" };

export function Alert({ tone = "info", title, children, live }: { tone?: "info" | "success" | "warning" | "danger"; title?: string; children?: ReactNode; live?: boolean }) {
  return (
    <div className={`alert${tone !== "info" ? ` alert-${tone}` : ""}`} role={live ? (tone === "danger" ? "alert" : "status") : undefined}>
      <Icon name={ICON[tone] ?? "info"} />
      <div>
        {title && <strong style={{ display: "block" }}>{title}</strong>}
        {children}
      </div>
    </div>
  );
}

export type FormState = { status: "idle" | "success" | "error"; message?: string; fieldErrors?: Record<string, string>; data?: Record<string, string> };
export const initialFormState: FormState = { status: "idle" };

export function FormMessage({ state }: { state: FormState }) {
  if (state.status === "idle" || !state.message) return <div aria-live="polite" />;
  return (
    <div aria-live="polite">
      <Alert tone={state.status === "success" ? "success" : "danger"} live>{state.message}</Alert>
    </div>
  );
}
