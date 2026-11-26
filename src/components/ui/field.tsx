import type { ComponentProps, ReactNode } from "react";
import { Icon } from "./icon";

type FieldBase = { id: string; label: string; hint?: ReactNode; error?: string; optional?: boolean };

function describedBy(id: string, hint?: ReactNode, error?: string) {
  return [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
}

export function FieldShell({ id, label, hint, error, optional, children, aside }: FieldBase & { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        <span>
          {label} {optional && <span className="optional">(opcional)</span>}
        </span>
        {aside}
      </label>
      {children}
      {hint && <div className="field-hint" id={`${id}-hint`}>{hint}</div>}
      {error && (
        <p className="field-error" id={`${id}-error`} role="alert">
          <Icon name="alert" size="sm" /> {error}
        </p>
      )}
    </div>
  );
}

export function TextField({ id, label, hint, error, optional, aside, ...rest }: FieldBase & { aside?: ReactNode } & Omit<ComponentProps<"input">, "id">) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} aside={aside}>
      <input id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} required={!optional} {...rest} />
    </FieldShell>
  );
}

export function TextArea({ id, label, hint, error, optional, ...rest }: FieldBase & Omit<ComponentProps<"textarea">, "id">) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      <textarea id={id} className="textarea" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} required={!optional} {...rest} />
    </FieldShell>
  );
}

export function SelectField({ id, label, hint, error, optional, options, placeholder, ...rest }: FieldBase & Omit<ComponentProps<"select">, "id"> & {
  options: { value: string; label: string }[]; placeholder?: string;
}) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      <select id={id} className="select" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} required={!optional} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </FieldShell>
  );
}

export function Checkbox({ name, children, defaultChecked, required, value = "true", type = "checkbox" }: {
  name: string; children: ReactNode; defaultChecked?: boolean; required?: boolean; value?: string; type?: "checkbox" | "radio";
}) {
  return (
    <label className="check">
      <input type={type} name={name} value={value} defaultChecked={defaultChecked} required={required} />
      <span>{children}</span>
    </label>
  );
}

export function Toggle({ name, label, description, defaultChecked }: { name: string; label: string; description?: string; defaultChecked?: boolean }) {
  return (
    <label className="toggle">
      <span>
        <strong className="text-sm">{label}</strong>
        {description && <span className="field-hint" style={{ display: "block" }}>{description}</span>}
      </span>
      <input type="checkbox" role="switch" name={name} value="true" defaultChecked={defaultChecked} />
    </label>
  );
}
