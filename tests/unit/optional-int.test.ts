import { describe, expect, it } from "vitest";
import { optionalInt } from "@/lib/validation/optional-int";

/**
 * Campos numéricos opcionais dos formulários da gestão chegam como "" quando deixados em branco.
 * z.coerce.number() convertia "" em 0: um serviço ficava com "cancelamento até 0 h antes" em vez
 * de "regra não definida", e uma obra sem andamento era tratada como 0%.
 */
describe("optionalInt", () => {
  const hours = optionalInt(0, 720);

  it("campo em branco vira ausente, não zero", () => {
    expect(hours.parse("")).toBeUndefined();
    expect(hours.parse(undefined)).toBeUndefined();
    expect(hours.parse("   ")).toBeUndefined();
  });

  it("número informado é convertido", () => {
    expect(hours.parse("0")).toBe(0);
    expect(hours.parse("24")).toBe(24);
  });

  it("recusa valor fora do intervalo ou não inteiro", () => {
    expect(hours.safeParse("721").success).toBe(false);
    expect(hours.safeParse("-1").success).toBe(false);
    expect(hours.safeParse("2.5").success).toBe(false);
    expect(hours.safeParse("abc").success).toBe(false);
  });
});
