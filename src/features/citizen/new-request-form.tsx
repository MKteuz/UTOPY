"use client";
import { useActionState, useMemo, useRef, useState } from "react";
import { Alert, initialFormState, type FormState } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { FieldShell } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatBytes } from "@/lib/formatting";
import { REQUEST_KIND_LABEL, type RequestKind } from "@/domain/requests";
import { createRequestAction } from "@/server/actions/citizen";
import { blocksImplicitSubmit } from "./request-form-keys";

type Category = { id: string; kind: string; name: string; description: string | null; accepts_attachments: boolean; accepts_location: boolean };
const STEPS = ["Serviço", "Detalhes", "Local e anexos", "Revisão"] as const;
const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

/**
 * Solicitação guiada em 4 etapas. Nada é gravado até "Enviar" (ou "Salvar rascunho");
 * o número de protocolo só aparece depois que o banco confirma o registro.
 */
export function NewRequestForm({ categories, schools, kind, preselected, channelAuthorized }: {
  categories: Category[]; schools: { id: string; name: string }[]; kind: RequestKind; preselected?: string; channelAuthorized: boolean;
}) {
  const [state, action] = useActionState<FormState, FormData>(createRequestAction, initialFormState);
  const [step, setStep] = useState(0);
  const [categoryId, setCategoryId] = useState(preselected && categories.some((c) => c.id === preselected) ? preselected : "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [precision, setPrecision] = useState<"none" | "approximate" | "exact">("none");
  const [place, setPlace] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const category = useMemo(() => categories.find((c) => c.id === categoryId), [categories, categoryId]);
  const errors = { ...localErrors, ...(state.fieldErrors ?? {}) };

  function validate(s: number) {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (!categoryId) e.categoryId = "Escolha o serviço.";
      if (kind === "school_infrastructure" && !schoolId) e.schoolId = "Escolha a escola.";
    }
    if (s === 1) {
      if (title.trim().length < 5) e.title = "Use pelo menos 5 caracteres.";
      if (description.trim().length < 20) e.description = "Descreva com pelo menos 20 caracteres.";
    }
    if (s === 2 && precision !== "none" && place.trim().length < 3) e.locationText = "Descreva o local ou escolha “sem localização”.";
    setLocalErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0];
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus());
      return false;
    }
    return true;
  }

  function pickFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list)) {
      if (!ACCEPT.split(",").includes(f.type)) { setFileError(`“${f.name}”: formato não aceito.`); continue; }
      if (f.size > 10 * 1024 * 1024) { setFileError(`“${f.name}” passa de 10 MB.`); continue; }
      if (next.length >= 3) { setFileError("Máximo de 3 arquivos."); break; }
      next.push(f);
      setFileError(null);
    }
    setFiles(next);
    syncFiles(next);
  }
  function syncFiles(list: File[]) {
    if (!fileInput.current) return;
    const dt = new DataTransfer();
    list.forEach((f) => dt.items.add(f));
    fileInput.current.files = dt.files;
  }
  function removeFile(i: number) {
    const next = files.filter((_, idx) => idx !== i);
    setFiles(next);
    syncFiles(next);
  }

  const goto = (n: number) => { if (n < step || validate(step)) { setStep(n); requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("[data-step-title]")?.focus()); } };

  return (
    <form ref={formRef} action={action} className="panel stack" noValidate encType="multipart/form-data"
      onKeyDown={(e) => { if (blocksImplicitSubmit({ key: e.key, step, tagName: (e.target as HTMLElement).tagName })) e.preventDefault(); }}>
      <ol className="steps" aria-label="Etapas">
        {STEPS.map((s, i) => (<li key={s} aria-current={i === step ? "step" : undefined} data-done={i < step ? "true" : undefined}>{s}</li>))}
      </ol>
      <div aria-live="polite">
        {state.status === "error" && state.message && <Alert tone="danger" live>{state.message}</Alert>}
      </div>

      {/* Campos persistentes (enviados mesmo quando a etapa não está visível) */}
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="categoryId" value={categoryId} />
      <input type="hidden" name="schoolId" value={schoolId} />
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="description" value={description} />
      <input type="hidden" name="locationPrecision" value={precision} />
      <input type="hidden" name="locationText" value={precision === "none" ? "" : place} />
      {isPublic && <input type="hidden" name="publicVisibility" value="true" />}
      <input ref={fileInput} type="file" name="attachments" multiple accept={ACCEPT} hidden onChange={(e) => pickFiles(e.target.files)} />

      {step === 0 && (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend tabIndex={-1} data-step-title><h2 style={{ fontSize: "var(--text-xl)" }}>{REQUEST_KIND_LABEL[kind]}: escolha o serviço</h2></legend>
          <div className="stack-sm" role="radiogroup" aria-label="Serviço" aria-describedby={errors.categoryId ? "cat-err" : undefined}>
            {categories.map((c) => (
              <label key={c.id} className="action-row" style={{ cursor: "pointer", background: c.id === categoryId ? "var(--accent-soft)" : undefined }}>
                <input type="radio" name="categoryId_choice" value={c.id} checked={c.id === categoryId} onChange={() => setCategoryId(c.id)} className="sr-only" />
                <span className="icon-circle">{c.id === categoryId ? <Icon name="check" /> : <Icon name={kind === "urban_report" ? "pin" : "inbox"} />}</span>
                <span><strong>{c.name}</strong>{c.description && <small>{c.description}</small>}</span>
                <span />
              </label>
            ))}
          </div>
          {errors.categoryId && <p className="field-error" id="cat-err" role="alert"><Icon name="alert" size="sm" />{errors.categoryId}</p>}
          {kind === "school_infrastructure" && (
            <FieldShell id="schoolId" label="Escola" error={errors.schoolId}>
              <select id="schoolId" name="schoolId_select" className="select" value={schoolId} onChange={(e) => setSchoolId(e.target.value)} aria-invalid={errors.schoolId ? true : undefined}>
                <option value="">Selecione</option>
                {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </FieldShell>
          )}
        </fieldset>
      )}

      {step === 1 && (
        <div className="stack">
          <h2 tabIndex={-1} data-step-title style={{ fontSize: "var(--text-xl)" }}>Conte o que acontece</h2>
          <FieldShell id="title" label="Título" error={errors.title} hint={`${title.length}/120 · Resuma em uma frase.`}>
            <input id="title" name="title_input" className="input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={errors.title ? true : undefined} />
          </FieldShell>
          <FieldShell id="description" label="Descrição" error={errors.description} hint={`${description.length}/4000 · O que acontece, desde quando e o que você espera. Não inclua dados de saúde ou de terceiros.`}>
            <textarea id="description" name="description_input" className="textarea" rows={6} maxLength={4000} value={description} onChange={(e) => setDescription(e.target.value)} aria-invalid={errors.description ? true : undefined} />
          </FieldShell>
        </div>
      )}

      {step === 2 && (
        <div className="stack">
          <h2 tabIndex={-1} data-step-title style={{ fontSize: "var(--text-xl)" }}>Local e anexos</h2>
          {category?.accepts_location !== false ? (
            <fieldset className="stack-sm" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="field-label">Localização <span className="optional">(opcional)</span></legend>
              <div className="segmented" role="radiogroup" aria-label="Precisão da localização">
                {(["none", "approximate", "exact"] as const).map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={precision === p} onClick={() => setPrecision(p)}>
                    {p === "none" ? "Sem localização" : p === "approximate" ? "Aproximada" : "Exata"}
                  </button>
                ))}
              </div>
              {precision !== "none" && (
                <FieldShell id="locationText" label={precision === "exact" ? "Endereço ou referência exata" : "Região ou referência aproximada"} error={errors.locationText}
                  hint="A localização fica visível só para você e para a equipe responsável.">
                  <input id="locationText" name="locationText_input" className="input" maxLength={200} value={place} onChange={(e) => setPlace(e.target.value)} aria-invalid={errors.locationText ? true : undefined} />
                </FieldShell>
              )}
            </fieldset>
          ) : <p className="field-hint">Este serviço não usa localização.</p>}

          {category?.accepts_attachments !== false && (
            <div className="field">
              <span className="field-label">Fotos ou documentos <span className="optional">(opcional)</span></span>
              <button type="button" className="dropzone" onClick={() => fileInput.current?.click()}
                onDragOver={(e) => { e.preventDefault(); e.currentTarget.dataset.drag = "true"; }}
                onDragLeave={(e) => { e.currentTarget.dataset.drag = "false"; }}
                onDrop={(e) => { e.preventDefault(); e.currentTarget.dataset.drag = "false"; pickFiles(e.dataTransfer.files); }}>
                <Icon name="upload" />
                <strong>Escolher arquivos</strong>
                <span className="field-hint">JPG, PNG, WebP ou PDF · até 10 MB cada · máximo 3</span>
              </button>
              {fileError && <p className="field-error" role="alert"><Icon name="alert" size="sm" />{fileError}</p>}
              {errors.attachments && <p className="field-error" role="alert"><Icon name="alert" size="sm" />{errors.attachments}</p>}
              {files.length > 0 && (
                <ul className="file-list">
                  {files.map((f, i) => (
                    <li key={`${f.name}-${i}`} className="file-item">
                      <Icon name={f.type === "application/pdf" ? "doc" : "paperclip"} />
                      <span><strong className="text-sm">{f.name}</strong><span className="field-hint" style={{ display: "block" }}>{formatBytes(f.size)}</span></span>
                      <button type="button" className="btn btn-quiet btn-sm" onClick={() => removeFile(i)} aria-label={`Remover ${f.name}`}>Remover</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {kind === "urban_report" && (
            <label className="toggle">
              <span><strong className="text-sm">Permitir exibição pública do problema</strong>
                <span className="field-hint" style={{ display: "block" }}>Só título, categoria e região aproximada podem aparecer. Seu nome, contatos e anexos nunca são públicos.</span></span>
              <input type="checkbox" role="switch" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
            </label>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="stack">
          <h2 tabIndex={-1} data-step-title style={{ fontSize: "var(--text-xl)" }}>Revise antes de enviar</h2>
          <dl className="meta-list panel-muted panel panel-tight">
            <div><dt>Tipo</dt><dd>{REQUEST_KIND_LABEL[kind]}</dd></div>
            <div><dt>Serviço</dt><dd>{category?.name ?? "—"}</dd></div>
            {kind === "school_infrastructure" && <div><dt>Escola</dt><dd>{schools.find((s) => s.id === schoolId)?.name ?? "—"}</dd></div>}
            <div><dt>Localização</dt><dd>{precision === "none" ? "Não informada" : `${place} (${precision === "exact" ? "exata" : "aproximada"})`}</dd></div>
            <div><dt>Anexos</dt><dd>{files.length ? files.map((f) => f.name).join(", ") : "Nenhum"}</dd></div>
            {kind === "urban_report" && <div><dt>Exibição pública</dt><dd>{isPublic ? "Permitida, sem dados pessoais" : "Não"}</dd></div>}
          </dl>
          <div className="stack-sm">
            <strong>{title}</strong>
            <p className="text-sm" style={{ whiteSpace: "pre-wrap" }}>{description}</p>
          </div>
          {!channelAuthorized && (
            <Alert tone="warning" title="O Utopy ainda não é canal oficial">
              Sua solicitação será gravada no Utopy e receberá um número de protocolo do sistema, mas isso não equivale a um protocolo oficial na prefeitura e não há prazo de resposta garantido.
            </Alert>
          )}
        </div>
      )}

      <div className="row-between" style={{ marginTop: 8 }}>
        {step > 0 ? <Button type="button" variant="quiet" icon="back" onClick={() => goto(step - 1)}>Voltar</Button> : <span />}
        {step < 3 ? (
          <Button type="button" iconAfter="arrow" onClick={() => goto(step + 1)}>Continuar</Button>
        ) : (
          <span className="row">
            <SubmitButton variant="secondary" name="intent" value="draft" pendingLabel="Salvando…">Salvar rascunho</SubmitButton>
            <SubmitButton name="intent" value="submit" icon="check" pendingLabel="Enviando…">Enviar solicitação</SubmitButton>
          </span>
        )}
      </div>
    </form>
  );
}
