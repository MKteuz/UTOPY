import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconName } from "./icon";

type Variant = "primary" | "secondary" | "outline" | "quiet" | "danger" | "inverse";
type Size = "sm" | "md" | "lg";

function classes(variant: Variant, size: Size, block?: boolean, extra?: string) {
  return ["btn", `btn-${variant}`, size !== "md" ? `btn-${size}` : "", block ? "btn-block" : "", extra ?? ""].filter(Boolean).join(" ");
}

type Common = { variant?: Variant; size?: Size; block?: boolean; icon?: IconName; iconAfter?: IconName; children: ReactNode };

export function Button({ variant = "primary", size = "md", block, icon, iconAfter, loading, children, className, ...rest }: Common & ComponentProps<"button"> & { loading?: boolean }) {
  return (
    <button className={classes(variant, size, block, className)} data-loading={loading ? "true" : undefined} aria-busy={loading || undefined} {...rest}>
      {icon && <Icon name={icon} size="sm" />}
      {children}
      {iconAfter && <Icon name={iconAfter} size="sm" />}
    </button>
  );
}

export function ButtonLink({ variant = "primary", size = "md", block, icon, iconAfter, children, className, ...rest }: Common & ComponentProps<typeof Link>) {
  return (
    <Link className={classes(variant, size, block, className)} {...rest}>
      {icon && <Icon name={icon} size="sm" />}
      {children}
      {iconAfter && <Icon name={iconAfter} size="sm" />}
    </Link>
  );
}

/**
 * Ação ainda indisponível: aparece desabilitada e SEMPRE com o motivo visível.
 * Nunca usamos botões decorativos.
 */
export function UnavailableAction({ children, reason, icon }: { children: ReactNode; reason: string; icon?: IconName }) {
  return (
    <span className="stack-sm" style={{ justifyItems: "start" }}>
      <button className="btn btn-secondary" type="button" disabled aria-describedby={undefined}>
        {icon && <Icon name={icon} size="sm" />}
        {children}
      </button>
      <span className="field-hint">{reason}</span>
    </span>
  );
}
