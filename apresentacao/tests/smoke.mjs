// Teste de fumaça: abre a apresentação, rola por todos os capítulos, testa interações e tira prints.
// Uso: node tests/smoke.mjs <url> <pasta-saida>
import { chromium } from "playwright";
const url = process.argv[2] ?? "http://localhost:4173/";
const out = process.argv[3] ?? "shots";
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
for (const vp of [{ name: "desk", width: 1440, height: 900 }, { name: "mob", width: 390, height: 844, isMobile: true, hasTouch: true }]) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => errors.push(`[${vp.name}] pageerror ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`[${vp.name}] console ${m.text()}`); });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => ({ webgl: !document.documentElement.classList.contains("no-webgl"), canvas: !!document.querySelector("canvas"), h: document.documentElement.scrollHeight }));
  console.log(vp.name, JSON.stringify(info));
  const ids = await page.$$eval("section.chapter", (s) => s.map((x) => [x.id, x.offsetTop, x.offsetHeight]));
  for (const [id, top, h] of ids) {
    for (const f of [0.25, 0.6]) {
      await page.evaluate((y) => window.scrollTo(0, y), top + h * f);
      await page.waitForTimeout(1600);
      await page.screenshot({ path: `${out}/${vp.name}-${id}-${Math.round(f * 100)}.png` });
    }
    const st = await page.evaluate(() => ({ ch: document.querySelector(".hud-chapter")?.textContent, l: getComputedStyle(document.querySelector(".x-screen-laptop")).opacity, p: getComputedStyle(document.querySelector(".x-screen-phone")).opacity }));
    console.log(vp.name, id, JSON.stringify(st));
  }
  // Interações
  const exp = ids.find((x) => x[0] === "experiencia");
  await page.evaluate((y) => window.scrollTo(0, y), exp[1] + exp[2] * 0.3); await page.waitForTimeout(1200);
  await page.click("text=Mobile"); await page.waitForTimeout(1600); await page.screenshot({ path: `${out}/${vp.name}-i-mobile.png` });
  const part = ids.find((x) => x[0] === "participacao");
  await page.evaluate((y) => window.scrollTo(0, y), part[1] + part[2] * 0.55); await page.waitForTimeout(1500);
  await page.click("text=Experimente apoiar"); await page.waitForTimeout(900); await page.screenshot({ path: `${out}/${vp.name}-i-apoio.png` });
  await page.keyboard.press("Home"); await page.waitForTimeout(2000);
  console.log(vp.name, "after Home", await page.evaluate(() => [window.scrollY, document.querySelector(".hud-chapter")?.textContent]));
  await page.close();
}
console.log("ERRORS", errors.length); errors.slice(0, 30).forEach((e) => console.log(e));
await browser.close();
