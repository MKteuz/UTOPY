import { store } from "../lib/store";

/**
 * Som 100% sintetizado no navegador (WebAudio) — nenhum arquivo de terceiros.
 * Só é criado depois que a pessoa liga o som (interação explícita).
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let pad: { stop: () => void } | null = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  return ctx;
}

function startPad(c: AudioContext) {
  const out = c.createGain();
  out.gain.value = 0.05;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 0.4;
  lp.connect(out); out.connect(master!);
  // Acorde suave (Ré maior com 9ª) com leve desafinação para um "ambiente de estúdio"
  const oscs = [146.83, 220, 293.66, 369.99, 329.63].flatMap((f, i) => [-3, 3].map((det) => {
    const o = c.createOscillator();
    o.type = i % 2 ? "sine" : "triangle";
    o.frequency.value = f; o.detune.value = det;
    const g = c.createGain(); g.gain.value = 0.12;
    o.connect(g); g.connect(lp); o.start();
    return o;
  }));
  const lfo = c.createOscillator(); const lg = c.createGain();
  lfo.frequency.value = 0.07; lg.gain.value = 380;
  lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
  return { stop: () => { [...oscs, lfo].forEach((o) => o.stop()); out.disconnect(); } };
}

export function setSound(on: boolean) {
  store.set({ sound: on });
  const c = ensure();
  if (!c || !master) return;
  if (on) {
    void c.resume();
    if (!pad) pad = startPad(c);
    master.gain.cancelScheduledValues(c.currentTime);
    master.gain.setTargetAtTime(1, c.currentTime, 0.6);
  } else {
    master.gain.cancelScheduledValues(c.currentTime);
    master.gain.setTargetAtTime(0, c.currentTime, 0.25);
  }
}

/** Pequenos sons de interface; silenciosos se o som estiver desligado. */
export function ui(kind: "tap" | "start" | "success" | "chapter") {
  if (!store.get().sound || !ctx || !master) return;
  const c = ctx, t = c.currentTime;
  const notes = kind === "success" ? [587.33, 880] : kind === "start" ? [440, 659.25] : kind === "chapter" ? [329.63] : [740];
  notes.forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.value = f;
    const s = t + i * 0.07;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(kind === "chapter" ? 0.05 : 0.08, s + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, s + (kind === "chapter" ? 0.9 : 0.35));
    o.connect(g); g.connect(master!); o.start(s); o.stop(s + 1);
  });
}
