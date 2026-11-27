/** Etapa de revisão: única em que o formulário de solicitação pode ser enviado. */
export const REVIEW_STEP = 3;

/**
 * Enter num campo de texto dispara o envio implícito do formulário. Antes da revisão isso
 * registraria a solicitação sem o cidadão revisar; textarea continua aceitando quebra de linha.
 */
export function blocksImplicitSubmit({ key, step, tagName }: { key: string; step: number; tagName: string }): boolean {
  return key === "Enter" && step < REVIEW_STEP && tagName === "INPUT";
}
