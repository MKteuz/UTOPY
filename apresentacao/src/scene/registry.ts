import * as THREE from "three";

/**
 * Ponte entre a cena WebGL e as camadas DOM.
 * - screens: a tela real (HTML) de cada dispositivo é projetada sobre o plano da tela 3D
 *   com uma transformação perspectiva (matrix3d) calculada a cada quadro.
 * - billboards: cartões DOM que acompanham pontos 3D (cartões que saem da tela, anel de módulos).
 */
export type ScreenSlot = {
  /** Objeto posicionado no centro da tela 3D, com +Z apontando para fora do vidro. */
  anchor: THREE.Object3D | null;
  /** Elemento DOM da tela (tamanho nativo w×h em px). */
  el: HTMLDivElement | null;
  /** Conteúdo que rola dentro da tela. */
  scroller: HTMLDivElement | null;
  w: number; h: number;
  /** Tamanho do vidro em unidades de mundo. */
  sw: number; sh: number;
  scroll: number;
};

export const screens: Record<"laptop" | "phone", ScreenSlot> = {
  laptop: { anchor: null, el: null, scroller: null, w: 1440, h: 900, sw: 2.92, sh: 1.825, scroll: 0 },
  phone: { anchor: null, el: null, scroller: null, w: 390, h: 844, sw: 0.76, sh: 1.645, scroll: 0 },
};

export type Billboard = { el: HTMLElement; pos: THREE.Vector3; opacity: number; scale: number };
export const billboards = new Map<string, Billboard>();

export function registerBillboard(id: string, el: HTMLElement | null) {
  if (!el) { billboards.delete(id); return; }
  const prev = billboards.get(id);
  billboards.set(id, { el, pos: prev?.pos ?? new THREE.Vector3(), opacity: prev?.opacity ?? 0, scale: prev?.scale ?? 1 });
}

/** Estado vivo (mutável, lido a cada quadro) que não deve causar re-renderização do React. */
export const live = {
  /** Scroll suavizado em alturas de tela. */
  u: 0,
  /** Giro extra do celular ao trocar de módulo por clique. */
  spin: 0,
  /** Ponteiro normalizado (-1..1) para paralaxe. */
  px: 0, py: 0,
  time: 0,
  laptopScreenWorld: new THREE.Vector3(),
  phoneScreenWorld: new THREE.Vector3(),
};

/** Elementos de cada capítulo: recebem --p (progresso local 0..1) a cada quadro para animações ligadas ao scroll. */
export const sectionEls: (HTMLElement | null)[] = [];
