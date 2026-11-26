import { defineConfig, devices } from "@playwright/test";

/**
 * E2E do portal público, autenticação e proteção de rotas.
 * Sem Supabase configurado, os testes verificam o modo "configuração pendente" (nada simulado).
 * Fluxos autenticados completos exigem um projeto Supabase de teste (ver docs/testing.md).
 */
const port = Number(process.env.E2E_PORT ?? 3100);
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, trace: "off" },
  webServer: process.env.E2E_EXTERNAL_SERVER ? undefined : { command: `npx next start -p ${port}`, port, reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
