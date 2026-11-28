import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PUBLIC = ["/", "/servicos", "/avisos", "/obras", "/educacao", "/transparencia", "/mapa", "/saude", "/transporte", "/participacao", "/enquetes", "/enquetes?situacao=encerradas", "/acontecendo",
  "/como-funciona", "/privacidade", "/termos", "/acessibilidade", "/contato", "/perguntas-frequentes", "/entrar", "/cadastro", "/recuperar-senha"];

for (const path of PUBLIC) {
  test(`${path}: sem rolagem horizontal, sem erros e sem violações axe (claro e escuro)`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const axe = await new AxeBuilder({ page: page as never }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

test("não há números de demonstração nem pré-visualização de sessão", async ({ page }) => {
  await page.goto("/");
  const text = await page.locator("body").innerText();
  for (const fake of ["128", "850", "R$ 12,8", "Pré-visualizar", "Mariana Costa"]) expect(text).not.toContain(fake);
  await expect(page.getByText("ainda não é canal oficial", { exact: false }).first()).toBeVisible();
});

test("tema manual persiste entre páginas", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.getByRole("button", { name: "Ativar tema escuro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/obras");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("sem Supabase, portais mostram configuração pendente e não simulam sessão", async ({ page }) => {
  for (const path of ["/cidadao", "/cidadao/protocolos/novo", "/gestao", "/gestao/permissoes"]) {
    await page.goto(path);
    await expect(page.getByText("Configuração pendente")).toBeVisible();
  }
  await page.goto("/entrar");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeDisabled();
});

test("redirecionamento aberto é neutralizado no login", async ({ page }) => {
  await page.goto("/entrar?next=https://evil.example");
  await expect(page.locator('input[name="next"]')).toHaveValue("/cidadao");
});

test("navegação por teclado alcança o conteúdo pelo atalho", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Pular para o conteúdo" })).toBeFocused();
});

test("cabeçalhos de segurança presentes", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
});
