"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { FieldShell, TextField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage, initialFormState, type FormState } from "@/components/feedback/alert";
import { acceptInvitationAction, recoverPasswordAction, resetPasswordAction, signInAction, signUpAction } from "@/server/actions/auth";

function PasswordField({ id, name, label, autoComplete, error, hint, aside }: {
  id: string; name: string; label: string; autoComplete: string; error?: string; hint?: React.ReactNode; aside?: React.ReactNode;
}) {
  const [visible, setVisible] = useState(false);
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} aside={aside}>
      <div className="input-group">
        <input id={id} name={name} type={visible ? "text" : "password"} className="input" autoComplete={autoComplete} required
          aria-invalid={error ? true : undefined} aria-describedby={describedBy} />
        <button type="button" className="icon-btn trail" aria-label={visible ? "Ocultar senha" : "Mostrar senha"} aria-pressed={visible}
          aria-controls={id} onClick={() => setVisible((v) => !v)}>
          <Icon name={visible ? "eyeOff" : "eye"} />
        </button>
      </div>
    </FieldShell>
  );
}

function PasswordRules({ value }: { value: string }) {
  const rules = [
    { ok: value.length >= 10, text: "Pelo menos 10 caracteres" },
    { ok: /[A-Za-zÀ-ÿ]/.test(value) && /\d/.test(value), text: "Letras e números" },
  ];
  return (
    <ul style={{ listStyle: "none", display: "flex", gap: 12, flexWrap: "wrap" }}>
      {rules.map((r) => (
        <li key={r.text} className="row" style={{ gap: 4, color: r.ok ? "var(--success)" : "var(--text-muted)" }}>
          <Icon name={r.ok ? "check" : "minus"} size="sm" />{r.text}<span className="sr-only">{r.ok ? " (atendido)" : " (pendente)"}</span>
        </li>
      ))}
    </ul>
  );
}

export function SignInForm({ next, profile, disabled }: { next?: string; profile: "cidadao" | "equipe"; disabled?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(signInAction, initialFormState);
  return (
    <form action={action} className="stack" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="profile" value={profile} />
      <FormMessage state={state} />
      <TextField id="email" name="email" type="email" label="E-mail" autoComplete="email" inputMode="email" defaultValue={state.data?.email} error={state.fieldErrors?.email} disabled={disabled} />
      <PasswordField id="password" name="password" label="Senha" autoComplete="current-password" error={state.fieldErrors?.password}
        aside={<Link className="link text-xs" href="/recuperar-senha">Esqueci minha senha</Link>} />
      <SubmitButton block size="lg" disabled={disabled} pendingLabel="Entrando…">Entrar</SubmitButton>
    </form>
  );
}

export function SignUpForm({ disabled, requiresApproval }: { disabled?: boolean; requiresApproval: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(signUpAction, initialFormState);
  const [pw, setPw] = useState("");
  return (
    <form action={action} className="stack" noValidate onChange={(e) => { const t = e.target as unknown as HTMLInputElement; if (t.name === "password") setPw(t.value); }}>
      <FormMessage state={state} />
      <TextField id="fullName" name="fullName" label="Nome completo" autoComplete="name" defaultValue={state.data?.fullName} error={state.fieldErrors?.fullName} disabled={disabled}
        hint="Em propostas públicas aparece só o seu primeiro nome ou o nome de exibição que você escolher." />
      <TextField id="email" name="email" type="email" label="E-mail" autoComplete="email" inputMode="email" defaultValue={state.data?.email} error={state.fieldErrors?.email} disabled={disabled}
        hint="É com ele que você vai entrar na Utopy." />
      <PasswordField id="password" name="password" label="Senha" autoComplete="new-password" error={state.fieldErrors?.password} hint={<PasswordRules value={pw} />} />
      <PasswordField id="confirmPassword" name="confirmPassword" label="Confirme a senha" autoComplete="new-password" error={state.fieldErrors?.confirmPassword} />
      <div className="field">
        <label className="check">
          <input type="checkbox" name="acceptTerms" value="true" aria-describedby={state.fieldErrors?.acceptTerms ? "acceptTerms-error" : undefined} />
          <span>Li e aceito os <Link className="link" href="/termos" target="_blank">termos de uso</Link> e o <Link className="link" href="/privacidade" target="_blank">aviso de privacidade</Link>.</span>
        </label>
        {state.fieldErrors?.acceptTerms && <p className="field-error" id="acceptTerms-error" role="alert"><Icon name="alert" size="sm" /> {state.fieldErrors.acceptTerms}</p>}
      </div>
      {requiresApproval && <p className="field-hint">Novas contas passam por aprovação antes de enviar solicitações. Você poderá ler as informações públicas normalmente.</p>}
      <SubmitButton block size="lg" disabled={disabled} pendingLabel="Criando conta…">Criar conta</SubmitButton>
    </form>
  );
}

export function RecoverForm({ disabled }: { disabled?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(recoverPasswordAction, initialFormState);
  return (
    <form action={action} className="stack" noValidate>
      <FormMessage state={state} />
      <TextField id="email" name="email" type="email" label="E-mail da conta" autoComplete="email" error={state.fieldErrors?.email} disabled={disabled} />
      <SubmitButton block size="lg" disabled={disabled || state.status === "success"} pendingLabel="Enviando…">Enviar link de redefinição</SubmitButton>
    </form>
  );
}

export function NewPasswordForm({ mode, disabled }: { mode: "reset" | "invite"; disabled?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(mode === "reset" ? resetPasswordAction : acceptInvitationAction, initialFormState);
  const [pw, setPw] = useState("");
  return (
    <form action={action} className="stack" noValidate onChange={(e) => { const t = e.target as unknown as HTMLInputElement; if (t.name === "password") setPw(t.value); }}>
      <FormMessage state={state} />
      <PasswordField id="password" name="password" label="Nova senha" autoComplete="new-password" error={state.fieldErrors?.password} hint={<PasswordRules value={pw} />} />
      <PasswordField id="confirmPassword" name="confirmPassword" label="Confirme a nova senha" autoComplete="new-password" error={state.fieldErrors?.confirmPassword} />
      <SubmitButton block size="lg" disabled={disabled} pendingLabel="Salvando…">{mode === "reset" ? "Salvar nova senha" : "Ativar acesso"}</SubmitButton>
    </form>
  );
}
