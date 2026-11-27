"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { MAP_KIND_COLOR as KIND_COLOR } from "@/domain/themes";

export type MapPoint = { id: string; name: string; kind: string; kindLabel: string; lat: number; lng: number; href: string | null; precision: string; source: string };


const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Base cartográfica: OpenStreetMap (dados ODbL, atribuição obrigatória exibida no mapa).
 * Marcadores vetoriais (sem imagens externas). Nenhuma geolocalização do visitante é usada.
 */
export function LeafletMap({ points }: { points: MapPoint[] }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">colaboradores do OpenStreetMap</a>',
      }).addTo(map);
      const layer = L.featureGroup();
      for (const p of points) {
        const m = L.circleMarker([p.lat, p.lng], {
          radius: p.precision === "approximate" ? 10 : 8, color: "#ffffff", weight: 2,
          fillColor: KIND_COLOR[p.kind] ?? "#235347", fillOpacity: p.precision === "approximate" ? 0.7 : 0.95,
        });
        const link = p.href ? `<p style="margin:6px 0 0"><a href="${esc(p.href)}">Ver detalhes</a></p>` : "";
        m.bindPopup(`<strong>${esc(p.name)}</strong><br><span>${esc(p.kindLabel)}${p.precision === "approximate" ? " · localização aproximada" : ""}</span>${link}<p style="margin:6px 0 0;font-size:11px;opacity:.75">Coordenada: ${esc(p.source)}</p>`);
        m.bindTooltip(p.name);
        m.addTo(layer);
      }
      layer.addTo(map);
      if (points.length) map.fitBounds(layer.getBounds().pad(0.15), { maxZoom: 15 });
      else map.setView([-23.853, -46.944], 13);
    })();
    return () => { cancelled = true; map?.remove(); };
  }, [points]);
  return <div ref={el} className="leaflet-host" style={{ position: "absolute", inset: 0 }} role="region" aria-label="Mapa interativo de São Lourenço da Serra. A mesma informação está na lista ao lado." />;
}
