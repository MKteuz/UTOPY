import { describe, expect, it } from "vitest";
import { blocksImplicitSubmit } from "@/features/citizen/request-form-keys";

/**
 * No formulário de nova solicitação, Enter num campo de texto das etapas 1-3 disparava o envio
 * implícito do formulário: a solicitação era registrada e enviada sem passar pela revisão.
 * Enter só pode enviar na etapa de revisão; em textarea continua quebrando linha.
 */
describe("Enter no formulário de solicitação", () => {
  it.each([0, 1, 2])("bloqueia envio implícito na etapa %i", (step) => {
    expect(blocksImplicitSubmit({ key: "Enter", step, tagName: "INPUT" })).toBe(true);
  });

  it("permite na revisão (última etapa)", () => {
    expect(blocksImplicitSubmit({ key: "Enter", step: 3, tagName: "INPUT" })).toBe(false);
  });

  it("não interfere em textarea nem em outras teclas", () => {
    expect(blocksImplicitSubmit({ key: "Enter", step: 1, tagName: "TEXTAREA" })).toBe(false);
    expect(blocksImplicitSubmit({ key: "a", step: 1, tagName: "INPUT" })).toBe(false);
  });
});
