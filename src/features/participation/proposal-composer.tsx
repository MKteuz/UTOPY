"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Alert, initialFormState, type FormState } from "@/components/feedback/alert";
import { FieldShell, SelectField, TextField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { createProposalAction } from "@/server/actions/citizen";

export function ProposalComposer({ topics }: { topics: { id: string; name: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(createProposalAction, initialFormState);
  const [health, setHealth] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.status === "success") ref.current?.reset(); }, [state]);
  const e = state.fieldErrors ?? {};
  const v = state.status === "error" ? state.data ?? {} : {};
  return (
    <form ref={ref} action={action} className="stack" noValidate>
      <div aria-live="polite">{state.message && <Alert tone={state.status === "success" ? "success" : "danger"} live>{state.message}</Alert>}</div>
      <TextField id="title" name="title" label="Título" maxLength={90} error={e.title} defaultValue={v.title} hint="Entre 10 e 90 caracteres." />
      <SelectField id="topicId" name="topicId" label="Tema" placeholder="Selecione" error={e.topicId} defaultValue={v.topicId}
        options={topics.map((t) => ({ value: t.id, label: t.name }))}
        onChange={(ev) => setHealth(topics.find((t) => t.id === ev.target.value)?.name === "Saúde")} />
      <FieldShell id="problem" label="Problema observado" error={e.problem} hint="Pelo menos 30 caracteres.">
        <textarea id="problem" name="problem" className="textarea" rows={3} maxLength={600} defaultValue={v.problem} aria-invalid={e.problem ? true : undefined} />
      </FieldShell>
      <FieldShell id="proposal" label="Proposta" error={e.proposal} hint="Pelo menos 30 caracteres.">
        <textarea id="proposal" name="proposal" className="textarea" rows={3} maxLength={600} defaultValue={v.proposal} aria-invalid={e.proposal ? true : undefined} />
      </FieldShell>
      {health && <p className="field-hint">Fale do serviço público, não de casos pessoais. Não inclua diagnósticos ou informações médicas.</p>}
      <TextField id="beneficiaries" name="beneficiaries" label="Quem se beneficia" optional maxLength={140} defaultValue={v.beneficiaries} />
      <TextField id="neighborhood" name="neighborhood" label="Bairro ou região" optional maxLength={80} defaultValue={v.neighborhood} />
      <div><SubmitButton pendingLabel="Publicando…">Publicar proposta</SubmitButton></div>
    </form>
  );
}
