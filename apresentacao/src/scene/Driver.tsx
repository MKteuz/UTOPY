import { useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CHAPTERS, STARTS, TOTAL, locate, moduleIndexAt, shotAt, statusIndexAt, wizardIndexAt } from "../story/chapters";
import { clamp, lerp, mixShot, range, type Shot } from "../lib/math";
import { quadToMatrix3d } from "../lib/homography";
import { store } from "../lib/store";
import { billboards, live, screens, sectionEls } from "./registry";

const FOV = 32;
const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
const flat = (s: Shot) => [
  ...s.cam, ...s.look, s.fit,
  ...s.L.p, ...s.L.r, s.L.s, s.L.lid,
  ...s.P.p, ...s.P.r, s.P.s, s.P.lid,
  s.lsc, s.psc,
];

// Posições dos cartões que "saem" da tela no capítulo 2 (relativas ao centro da cena).
const CARD_ANCHORS: [number, number, number][] = [[-2.7, 1.45, 0.5], [2.75, 1.5, 0.4], [-3.0, 0.15, 1.2], [3.0, 0.05, 1.3], [-2.1, -1.0, 1.7], [2.2, -1.05, 1.8]];
const CARD_ANCHORS_PORTRAIT: [number, number, number][] = [[-0.95, 2.5, 0.6], [0.95, 2.35, 0.7], [-1.05, -1.4, 1.2], [1.05, -1.55, 1.3], [-0.9, -2.6, 1.6], [0.9, -2.75, 1.7]];
const RING_COUNT = 10;

/**
 * Deslocamento do quadro (fração da tela) para afastar os aparelhos do bloco de texto de cada capítulo.
 * x > 0 move o conteúdo 3D para a direita; y > 0 move para cima. Aplicado com setViewOffset,
 * então as telas e os cartões projetados acompanham automaticamente.
 */
const OFFSET_WIDE: Record<string, [number, number]> = {
  "o-que-e": [0, -0.12], experiencia: [0.15, 0], protocolos: [0.05, 0], participacao: [0.12, 0],
  confianca: [-0.15, 0], resumo: [0, -0.1], final: [0, -0.2],
};
const OFFSET_TALL: Record<string, [number, number]> = {
  "o-que-e": [0, -0.1], experiencia: [0, 0.22], servicos: [0, 0.22], protocolos: [0, 0.22], informacao: [0, 0.22],
  participacao: [0, 0.22], confianca: [0, 0.22], final: [0, -0.16],
};

export function Driver({ laptop, lid, phone }: {
  laptop: RefObject<THREE.Group | null>; lid: RefObject<THREE.Group | null>; phone: RefObject<THREE.Group | null>;
}) {
  const { camera, size } = useThree();
  const cur = useRef<number[] | null>(null);
  const off = useRef<[number, number]>([0, 0]);
  // Giro do celular ao trocar de tela no capítulo 6: a tela troca na metade, de costas para a câmera.
  const flip = useRef<{ start: number; to: import("../lib/store").ScreenKey } | null>(null);
  const shownPs = useRef<import("../lib/store").ScreenKey>("home");
  const tmp = useRef({ v: new THREE.Vector3(), n: new THREE.Vector3(), q: new THREE.Quaternion(), look: new THREE.Vector3(), corners: [0, 0, 0, 0].map(() => new THREE.Vector3()) });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const s = store.get();
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const lay = { portrait: aspect < 0.9 };
    live.time += dt;

    // 1. Scroll suavizado (em alturas de tela)
    const target = clamp(window.scrollY / Math.max(1, window.innerHeight), 0, TOTAL);
    live.u = s.reducedMotion ? target : damp(live.u, target, 7, dt);
    const { i, t } = locate(live.u);
    const ch = CHAPTERS[i];

    // 2. Enquadramento do roteiro, suavizado de novo para que cliques também tenham inércia
    const shot = shotAt(live.u, lay, s, mixShot);
    const goal = flat(shot);
    if (!cur.current || s.reducedMotion) cur.current = goal.slice();
    else for (let k = 0; k < goal.length; k++) cur.current[k] = damp(cur.current[k], goal[k], 4.2, dt);
    const c = cur.current;
    let o = 0;
    const camP = new THREE.Vector3(c[o++], c[o++], c[o++]);
    const look = tmp.current.look.set(c[o++], c[o++], c[o++]);
    const fit = c[o++];
    const L = { p: [c[o++], c[o++], c[o++]], r: [c[o++], c[o++], c[o++]], s: c[o++], lid: c[o++] };
    const P = { p: [c[o++], c[o++], c[o++]], r: [c[o++], c[o++], c[o++]], s: c[o++], lid: c[o++] };
    const lsc = c[o++], psc = c[o++];

    // 3. Paralaxe do ponteiro e flutuação suave
    const idle = s.reducedMotion ? 0 : 1;
    camP.x += live.px * 0.22 * idle;
    camP.y += live.py * 0.14 * idle;
    // Em telas estreitas, afasta a câmera até a largura pedida caber no quadro
    const dir = camP.clone().sub(look);
    const need = (fit / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * aspect)) * 1.1;
    if (dir.length() < need) camP.copy(look).add(dir.setLength(need));
    cam.fov = FOV;
    cam.position.copy(camP);
    cam.lookAt(look);
    const og = (lay.portrait ? OFFSET_TALL : OFFSET_WIDE)[ch.id] ?? [0, 0];
    off.current[0] = s.reducedMotion ? og[0] : damp(off.current[0], og[0], 3, dt);
    off.current[1] = s.reducedMotion ? og[1] : damp(off.current[1], og[1], 3, dt);
    cam.setViewOffset(size.width, size.height, -off.current[0] * size.width, off.current[1] * size.height, size.width, size.height);
    cam.updateProjectionMatrix();

    const fl = Math.sin(live.time * 0.9) * 0.035 * idle;
    const fl2 = Math.sin(live.time * 0.7 + 1.3) * 0.045 * idle;
    if (laptop.current && lid.current) {
      laptop.current.position.set(L.p[0], L.p[1] + fl, L.p[2]);
      laptop.current.rotation.set(L.r[0] + fl * 0.3, L.r[1], L.r[2]);
      laptop.current.scale.setScalar(Math.max(0.0001, L.s));
      laptop.current.visible = L.s > 0.02;
      lid.current.rotation.x = lerp(Math.PI / 2 * 0.985, -0.21, clamp(L.lid));
    }
    if (phone.current) {
      phone.current.position.set(P.p[0], P.p[1] + fl2, P.p[2]);
      phone.current.rotation.set(P.r[0] + fl2 * 0.4, P.r[1] + live.spin, P.r[2] + fl2 * 0.15);
      phone.current.scale.setScalar(Math.max(0.0001, P.s));
      phone.current.visible = P.s > 0.02;
    }

    // Troca de tela do celular com giro (capítulo de informação pública)
    let ps = shot.ps;
    if (ch.id === "informacao" && ps !== shownPs.current && !s.reducedMotion) {
      if (!flip.current || flip.current.to !== ps) flip.current = { start: live.time, to: ps };
    } else if (ch.id !== "informacao" || s.reducedMotion) { flip.current = null; shownPs.current = ps; }
    if (flip.current) {
      const e = clamp((live.time - flip.current.start) / 1.05);
      live.spin = Math.PI * 2 * (e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2);
      if (e >= 0.5) shownPs.current = flip.current.to;
      if (e >= 1) { flip.current = null; live.spin = 0; }
    } else live.spin = 0;
    ps = shownPs.current;

    // 4. Estado exibido nas camadas de texto
    const shown = ch.id === "servicos" ? wizardIndexAt(t, s) : ch.id === "protocolos" ? statusIndexAt(t, s) : ch.id === "informacao" ? moduleIndexAt(t, s) : 0;
    store.set({ chapter: i, progress: live.u / TOTAL, lscreen: shot.ls, pscreen: ps, shown });
    for (let k = 0; k < sectionEls.length; k++) {
      const el = sectionEls[k];
      if (el) el.style.setProperty("--p", clamp((live.u - STARTS[k]) / CHAPTERS[k].len, -1, 2).toFixed(4));
    }

    // 5. Telas reais projetadas sobre o vidro
    camera.updateMatrixWorld();
    const depth: { el: HTMLDivElement; d: number }[] = [];
    (["laptop", "phone"] as const).forEach((key) => {
      const slot = screens[key];
      const el = slot.el;
      if (!el) return;
      slot.scroll = key === "laptop" ? lsc : psc;
      if (slot.scroller) slot.scroller.style.transform = `translate3d(0, ${-slot.scroll.toFixed(1)}px, 0)`;
      const a = slot.anchor;
      const devScale = key === "laptop" ? L.s : P.s;
      if (!a || devScale < 0.05) { el.style.opacity = "0"; el.style.visibility = "hidden"; return; }
      a.updateWorldMatrix(true, false);
      const { v, n, q, corners } = tmp.current;
      a.getWorldPosition(v);
      (key === "laptop" ? live.laptopScreenWorld : live.phoneScreenWorld).copy(v);
      a.getWorldQuaternion(q);
      n.set(0, 0, 1).applyQuaternion(q);
      const toCam = camera.position.clone().sub(v).normalize();
      const facing = n.dot(toCam);
      const op = clamp((facing - 0.08) / 0.22) * clamp((devScale - 0.45) / 0.3);
      if (op <= 0.001) { el.style.opacity = "0"; el.style.visibility = "hidden"; return; }
      const hw = slot.sw / 2, hh = slot.sh / 2;
      const pts: number[] = [];
      let behind = false;
      [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]].forEach(([x, y], idx) => {
        const p = corners[idx].set(x, y, 0);
        a.localToWorld(p);
        p.project(camera);
        if (p.z > 1) behind = true;
        pts.push((p.x + 1) / 2 * size.width, (1 - p.y) / 2 * size.height);
      });
      const m = behind ? null : quadToMatrix3d(slot.w, slot.h, pts);
      if (!m) { el.style.opacity = "0"; el.style.visibility = "hidden"; return; }
      el.style.visibility = "visible";
      el.style.opacity = op.toFixed(3);
      el.style.transform = m;
      // Reflexo do vidro acompanha o ângulo do aparelho
      el.style.setProperty("--glare", (n.x * 60 + 50).toFixed(1) + "%");
      depth.push({ el, d: camera.position.distanceTo(v) });
    });
    depth.sort((x, y) => y.d - x.d).forEach((x, k) => { x.el.style.zIndex = String(2 + k); });

    // 6. Cartões que acompanham pontos 3D
    const t2 = live.u - STARTS[1];
    const t9 = live.u - STARTS[8];
    const anchors = lay.portrait ? CARD_ANCHORS_PORTRAIT : CARD_ANCHORS;
    billboards.forEach((b, id) => {
      let vis = 0;
      if (id.startsWith("card-")) {
        const k = Number(id.slice(5));
        const e = range(t2, 0.25 + k * 0.13, 0.95 + k * 0.13);
        const out = 1 - range(t2, CHAPTERS[1].len - 0.35, CHAPTERS[1].len + 0.3);
        vis = e * out * (t2 > -0.2 ? 1 : 0);
        const ease = 1 - Math.pow(1 - e, 3);
        const a = anchors[k];
        b.pos.set(lerp(live.laptopScreenWorld.x, a[0], ease), lerp(live.laptopScreenWorld.y, a[1], ease), lerp(live.laptopScreenWorld.z, a[2], ease));
        b.pos.y += Math.sin(live.time * 0.8 + k) * 0.05 * idle;
        b.scale = lerp(0.35, 1, ease);
      } else if (id.startsWith("ring-")) {
        const k = Number(id.slice(5));
        const ang = (k / RING_COUNT) * Math.PI * 2 + live.time * 0.12 * idle + t9 * 0.6;
        const R = lay.portrait ? 2.3 : 3.7;
        vis = range(t9, 0.05 + k * 0.05, 0.55 + k * 0.05) * (1 - range(t9, CHAPTERS[8].len - 0.4, CHAPTERS[8].len + 0.2));
        b.pos.set(0.2 + Math.cos(ang) * R, Math.sin(ang * 2 + k) * 0.35 + (lay.portrait ? -0.4 : 0.1), 0.2 + Math.sin(ang) * R);
        b.scale = 1;
      }
      b.opacity = vis;
      const p = tmp.current.v.copy(b.pos);
      const dist = camera.position.distanceTo(p);
      p.project(camera);
      if (vis < 0.01 || p.z > 1) { b.el.style.opacity = "0"; b.el.style.visibility = "hidden"; return; }
      const x = (p.x + 1) / 2 * size.width, y = (1 - p.y) / 2 * size.height;
      const k = clamp((8 / dist) * b.scale, 0.25, 1.6) * (lay.portrait ? 0.82 : 1);
      b.el.style.visibility = "visible";
      b.el.style.opacity = vis.toFixed(3);
      b.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${k.toFixed(3)})`;
      b.el.style.zIndex = String(Math.round(100 - dist * 4));
    });
  });

  return null;
}
