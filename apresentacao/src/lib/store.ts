import { useSyncExternalStore } from "react";

/** Estado global mínimo (sem dependências extras). */
export type ScreenKey =
  | "home" | "home-status" | "servicos" | "cidadao"
  | "wizard-0" | "wizard-1" | "wizard-2" | "wizard-3" | "wizard-sent"
  | "protocolo" | "avisos" | "obras" | "transparencia" | "educacao" | "saude" | "transporte" | "mapa"
  | "participacao" | "proposta";

export type RequestStatusKey = "draft" | "submitted" | "triage" | "in_progress" | "waiting_citizen" | "resolved" | "closed";

export type AppState = {
  /** Capítulo atual (derivado do scroll). */
  chapter: number;
  /** Progresso global do scroll, 0..1. */
  progress: number;
  /** Interações que sobrepõem o roteiro do scroll. */
  view: "auto" | "desktop" | "mobile" | "compare";
  wizardStep: number | null;
  status: RequestStatusKey | null;
  module: "avisos" | "obras" | "transparencia" | "educacao" | "saude" | "transporte" | null;
  /** Demonstração de apoio (nunca gravada). */
  demoSupported: boolean;
  demoProposalOpen: boolean;
  sound: boolean;
  reducedMotion: boolean;
  /** Tela exibida em cada dispositivo (definida pelo rig a partir do roteiro + interações). */
  lscreen: ScreenKey;
  pscreen: ScreenKey;
  /** Item destacado no capítulo atual (etapa, situação ou módulo), derivado do scroll ou do clique. */
  shown: number;
};

let state: AppState = {
  chapter: 0,
  progress: 0,
  view: "auto",
  wizardStep: null,
  status: null,
  module: null,
  demoSupported: false,
  demoProposalOpen: false,
  sound: false,
  reducedMotion: typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  lscreen: "home",
  pscreen: "home",
  shown: 0,
};

const listeners = new Set<() => void>();

export const store = {
  get: () => state,
  set(patch: Partial<AppState>) {
    let changed = false;
    for (const k in patch) {
      const key = k as keyof AppState;
      if (state[key] !== patch[key]) { changed = true; break; }
    }
    if (!changed) return;
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => { listeners.delete(l); };
  },
};

export function useStore<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => select(store.get()), () => select(store.get()));
}
