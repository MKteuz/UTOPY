import { Suspense, lazy, useEffect, useState } from "react";
import { live } from "./scene/registry";
import { store, useStore } from "./lib/store";
import { ScreenLayer } from "./ux/ScreenLayer";
import { Story } from "./sections/Story";
import { Hud } from "./hud/Hud";

const Stage = lazy(() => import("./scene/Stage").then((m) => ({ default: m.Stage })));

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}

/** Aparelhos modestos: poucos núcleos, pouca memória, economia de dados ou tela pequena com alta densidade. */
function detectLowPower() {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 4 || !!n.connection?.saveData;
}

export function App() {
  const [gl] = useState(hasWebGL);
  const [lowPower] = useState(detectLowPower);
  const reduced = useStore((s) => s.reducedMotion);

  useEffect(() => {
    document.documentElement.classList.toggle("no-webgl", !gl);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => store.set({ reducedMotion: mq.matches });
    mq.addEventListener("change", onMq);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      live.px = (e.clientX / window.innerWidth) * 2 - 1;
      live.py = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => { mq.removeEventListener("change", onMq); window.removeEventListener("pointermove", onMove); };
  }, [gl]);

  return (
    <>
      <div className="studio" aria-hidden="true"><div className="glow" /><div className="grain" /></div>
      {gl && <Suspense fallback={null}><Stage lowPower={lowPower} reduced={reduced} /></Suspense>}
      <ScreenLayer />
      {!gl && <p className="nogl-note">Seu navegador não ativou gráficos 3D — mostrando a versão simplificada.</p>}
      <Story />
      <Hud />
    </>
  );
}
