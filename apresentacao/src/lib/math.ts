import type { ScreenKey } from "./store";

export type V3 = [number, number, number];
/** Estado de um dispositivo: posição, rotação (rad), escala e abertura da tampa (só notebook, 0..1). */
export type Dev = { p: V3; r: V3; s: number; lid: number };
export type Shot = {
  cam: V3;
  look: V3;
  /** Largura (unidades de mundo) que precisa caber no quadro; o rig afasta a câmera em telas estreitas. */
  fit: number;
  L: Dev;
  P: Dev;
  ls: ScreenKey;
  ps: ScreenKey;
  /** Rolagem do conteúdo dentro de cada tela, em px. */
  lsc: number;
  psc: number;
};

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
export const ease = (t: number) => { const x = clamp(t); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const range = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lv = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ld = (a: Dev, b: Dev, t: number): Dev => ({ p: lv(a.p, b.p, t), r: lv(a.r, b.r, t), s: lerp(a.s, b.s, t), lid: lerp(a.lid, b.lid, t) });

export function mixShot(a: Shot, b: Shot, t: number): Shot {
  return {
    cam: lv(a.cam, b.cam, t),
    look: lv(a.look, b.look, t),
    fit: lerp(a.fit, b.fit, t),
    L: ld(a.L, b.L, t),
    P: ld(a.P, b.P, t),
    ls: t < 0.5 ? a.ls : b.ls,
    ps: t < 0.5 ? a.ps : b.ps,
    lsc: lerp(a.lsc, b.lsc, t),
    psc: lerp(a.psc, b.psc, t),
  };
}

/** Interpola uma sequência de paradas (t crescente) com suavização entre elas. */
export function seq(t: number, stops: [number, Shot][]): Shot {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [ta, a] = stops[i];
    const [tb, b] = stops[i + 1];
    if (t <= tb) return mixShot(a, b, ease((t - ta) / (tb - ta)));
  }
  return stops[stops.length - 1][1];
}

export const dev = (p: V3, r: V3 = [0, 0, 0], s = 1, lid = 1): Dev => ({ p, r, s, lid });
