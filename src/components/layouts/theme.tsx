"use client";
import { useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icon";

const KEY = "utopy-theme";
type Theme = "light" | "dark";

/**
 * Script inline executado antes da primeira pintura: aplica a preferência salva
 * ou, na primeira visita, a do sistema. Evita o "flash" de tema incorreto.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}})();`;

function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
const getTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light" as Theme);
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className={className ?? "icon-btn"}
      aria-label={next === "dark" ? "Ativar tema escuro" : "Ativar tema claro"}
      title={next === "dark" ? "Tema escuro" : "Tema claro"}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem(KEY, next); } catch { /* armazenamento indisponível: vale só nesta visita */ }
      }}
    >
      <span suppressHydrationWarning><Icon name={theme === "dark" ? "sun" : "moon"} /></span>
    </button>
  );
}
