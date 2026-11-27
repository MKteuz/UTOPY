import { useEffect, useRef, useState } from "react";
import { CHAPTERS } from "../story/chapters";
import { store, useStore } from "../lib/store";
import { Icon, LogoMark } from "../ux/icon";
import { scrollToChapter, PLATFORM_URL } from "../sections/Story";
import { setSound, ui } from "./audio";

export function Hud() {
  const chapter = useStore((s) => s.chapter);
  const progress = useStore((s) => s.progress);
  const sound = useStore((s) => s.sound);
  const [open, setOpen] = useState(false);
  const last = useRef(chapter);

  // Ao trocar de capítulo: limpa escolhas manuais e toca um som discreto (se ligado).
  useEffect(() => {
    if (last.current === chapter) return;
    last.current = chapter;
    store.set({ view: "auto", wizardStep: null, status: null, module: null });
    ui("chapter");
  }, [chapter]);

  // Teclado: setas, PageUp/PageDown, Home/End, Esc fecha o menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const c = store.get().chapter;
      let to: number | null = null;
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "PageDown") to = c + 1;
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp") to = c - 1;
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = CHAPTERS.length - 1;
      else if (e.key === "Escape") setOpen(false);
      if (to !== null && to >= 0 && to < CHAPTERS.length) { e.preventDefault(); scrollToChapter(to); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const c = CHAPTERS[chapter];
  return (
    <>
      <header className="hud-top">
        <a className="hud-brand" href={PLATFORM_URL} target="_blank" rel="noopener" aria-label="Abrir a plataforma Utopy">
          <span className="brand-mark"><LogoMark /></span><span>utopy</span><small>apresentação</small>
        </a>
        <div className="hud-actions">
          <button className="hud-btn" aria-pressed={sound} onClick={() => setSound(!sound)} aria-label={sound ? "Desligar som" : "Ligar som"}>
            <span className={`eq ${sound ? "on" : ""}`} aria-hidden="true"><i /><i /><i /><i /></span>
            <span className="hide-s">{sound ? "Som ligado" : "Som"}</span>
          </button>
          <button className="hud-btn" aria-expanded={open} aria-controls="chapter-menu" onClick={() => setOpen(!open)}>
            <Icon name={open ? "close" : "menu"} size="sm" /><span className="hide-s">Capítulos</span>
          </button>
        </div>
      </header>

      <nav id="chapter-menu" className="menu" data-open={open} aria-label="Capítulos" aria-hidden={!open} inert={!open}>
        <ol>
          {CHAPTERS.map((ch, i) => (
            <li key={ch.id}>
              <button aria-current={i === chapter ? "step" : undefined} onClick={() => { setOpen(false); ui("tap"); scrollToChapter(i); }}>
                <span className="num">{ch.num}</span><span>{ch.menu}</span><small>{ch.title}</small>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <footer className="hud-bottom">
        <div className="hud-chapter" aria-live="polite"><span>{c.num}</span> / 10 · {c.menu}</div>
        <div className="progress" role="progressbar" aria-label="Progresso da apresentação" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          {CHAPTERS.map((ch, i) => <i key={ch.id} data-on={i <= chapter} />)}
          <b style={{ transform: `scaleX(${progress})` }} />
        </div>
        <div className="hud-nav">
          <button className="hud-btn round" disabled={chapter === 0} onClick={() => scrollToChapter(chapter - 1)} aria-label="Capítulo anterior"><Icon name="back" size="sm" /></button>
          <button className="hud-btn round" disabled={chapter === CHAPTERS.length - 1} onClick={() => scrollToChapter(chapter + 1)} aria-label="Próximo capítulo"><Icon name="arrow" size="sm" /></button>
          <button className="hud-btn round" onClick={() => scrollToChapter(0)} aria-label="Reiniciar"><Icon name="history" size="sm" /></button>
        </div>
      </footer>
    </>
  );
}
