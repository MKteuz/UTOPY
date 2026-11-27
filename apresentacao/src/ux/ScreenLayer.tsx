import { useStore, type ScreenKey } from "../lib/store";
import { screens } from "../scene/registry";
import { ScreenContent } from "./Screens";

const PATHS: Partial<Record<ScreenKey, string>> = {
  home: "/", "home-status": "/", servicos: "/servicos", cidadao: "/cidadao", protocolo: "/cidadao/protocolos",
  "wizard-0": "/cidadao/protocolos/novo", "wizard-1": "/cidadao/protocolos/novo", "wizard-2": "/cidadao/protocolos/novo",
  "wizard-3": "/cidadao/protocolos/novo", "wizard-sent": "/cidadao/protocolos", participacao: "/participacao", proposta: "/cidadao/participacao",
};

function DeviceScreen({ device }: { device: "laptop" | "phone" }) {
  const key = useStore((s) => (device === "laptop" ? s.lscreen : s.pscreen));
  const slot = screens[device];
  const chrome = device === "laptop" ? 34 : 0;
  return (
    <div
      className={`x-screen x-screen-${device}`}
      ref={(el) => { slot.el = el; }}
      style={{ width: slot.w, height: slot.h }}
      aria-hidden="true"
    >
      {device === "laptop" ? (
        <div className="x-browser"><span /><span /><span /><div className="x-url">utopy.vercel.app{PATHS[key] ?? `/${key}`}</div></div>
      ) : (
        <div className="x-statusbar"><span>9:41</span><i className="x-island" /><span className="x-sig">●●● ▮</span></div>
      )}
      <div className="ux" style={{ height: slot.h - chrome, ["--ux-vh" as string]: `${slot.h - chrome}px`, paddingTop: device === "phone" ? 44 : 0 }}>
        <div className="x-scroller" ref={(el) => { slot.scroller = el; }}>
          <div className="x-swap" key={key}><ScreenContent k={key} /></div>
        </div>
      </div>
      <div className="x-glare" />
    </div>
  );
}

/** Camada DOM com as duas telas; o Driver projeta cada uma sobre o vidro do aparelho a cada quadro. */
export function ScreenLayer() {
  return (
    <div className="x-screens">
      <DeviceScreen device="laptop" />
      <DeviceScreen device="phone" />
    </div>
  );
}
