import type { ReactNode } from "react";

export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

export function Tag({ tone = "neutral", plain, outline, children }: { tone?: Tone; plain?: boolean; outline?: boolean; children: ReactNode }) {
  const cls = ["tag", tone !== "neutral" ? `tag-${tone}` : "", plain ? "tag-plain" : "", outline ? "tag-outline" : ""].filter(Boolean).join(" ");
  return <span className={cls}>{children}</span>;
}
