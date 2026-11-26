"use client";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { Alert, initialFormState, type FormState } from "@/components/feedback/alert";

/**
 * Formulário genérico ligado a uma Server Action com feedback acessível (aria-live).
 * Erros por campo são listados no resumo; formulários centrais usam componentes dedicados.
 */
export function ActionForm({ action, children, className, resetOnSuccess, id }: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode; className?: string; resetOnSuccess?: boolean; id?: string;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (resetOnSuccess && state.status === "success") ref.current?.reset(); }, [state, resetOnSuccess]);
  const errors = state.fieldErrors ? Object.values(state.fieldErrors) : [];
  return (
    <form ref={ref} action={formAction} className={className ?? "stack"} noValidate id={id}>
      <div aria-live="polite">
        {state.status !== "idle" && state.message && (
          <Alert tone={state.status === "success" ? "success" : "danger"} live>
            {state.message}
            {errors.length > 0 && <ul style={{ paddingLeft: "1.1em", marginTop: 4 }}>{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
          </Alert>
        )}
      </div>
      {children}
    </form>
  );
}
