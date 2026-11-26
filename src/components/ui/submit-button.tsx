"use client";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import { Button } from "./button";
import type { IconName } from "./icon";

/** Botão de envio com estado de carregamento ligado ao formulário (useFormStatus). */
export function SubmitButton({ children, variant = "primary", block, size = "md", icon, disabled, name, value, pendingLabel }: {
  children: ReactNode; variant?: "primary" | "secondary" | "outline" | "danger" | "quiet"; block?: boolean; size?: "sm" | "md" | "lg";
  icon?: IconName; disabled?: boolean; name?: string; value?: string; pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} block={block} size={size} icon={icon} loading={pending} disabled={disabled || pending} name={name} value={value}>
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}
