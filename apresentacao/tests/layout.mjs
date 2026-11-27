// Mede, em cada capítulo, onde ficam o texto e as telas projetadas, e quanto se sobrepõem.
import { chromium } from "playwright";
const url = process.argv[2] ?? "http://localhost:4173/";
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const vp of [{ n: "desk", width: 1440, height: 900 }, { n: "mob", width: 390, height: 844, isMobile: true, hasTouch: true }]) {
  const p = await b.newPage({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch });
  await p.goto(url, { waitUntil: "networkidle" }); await p.waitForTimeout(2000);
  const ids = await p.$$eval("section.chapter", (s) => s.map((x) => [x.id, x.offsetTop, x.offsetHeight]));
  for (const [id, top, h] of ids) for (const f of [0.3, 0.6]) {
    await p.evaluate((y) => window.scrollTo(0, y), top + h * f); await p.waitForTimeout(2200);
    const r = await p.evaluate((id) => {
      const R = (e) => { if (!e) return null; const s = getComputedStyle(e); if (s.visibility === "hidden" || +s.opacity < 0.05) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
      const sec = document.getElementById(id); const pin = sec.querySelector(".pin");
      const copy = R(sec.querySelector(".copy")); const L = R(document.querySelector(".x-screen-laptop")); const P = R(document.querySelector(".x-screen-phone"));
      const ov = (a, b) => { if (!a || !b) return 0; const w = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])), hh = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])); return Math.round(100 * w * hh / ((a[2] - a[0]) * (a[3] - a[1]) || 1)); };
      const bbs = [...document.querySelectorAll(".bb")].filter((e) => getComputedStyle(e).visibility !== "hidden" && +getComputedStyle(e).opacity > 0.2).length;
      return { pinOp: getComputedStyle(pin).opacity.slice(0, 4), copy, L, P, ovL: ov(copy, L), ovP: ov(copy, P), bbs };
    }, id);
    console.log(vp.n, id, f, JSON.stringify(r));
  }
  await p.close();
}
await b.close();
