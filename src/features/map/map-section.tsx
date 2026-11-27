import Link from "next/link";
import { StateMessage } from "@/components/feedback/data-state";
import { Icon, type IconName } from "@/components/ui/icon";
import { Tag } from "@/components/ui/tag";
import { MAP_KIND_COLOR as KIND_COLOR, MAP_KIND_LABEL } from "@/domain/themes";
import { listMapPlaces } from "@/server/repositories/engagement";
import { LeafletMap, type MapPoint } from "./leaflet-map";

const KIND_ICON: Record<string, IconName> = { school: "school", public_space: "pin", public_service: "building", work: "crane", issue: "alert", interest: "info" };
const ORDER = ["work", "issue", "public_space", "public_service", "school", "interest"];

/**
 * Pontos públicos com coordenada de origem conhecida (OpenStreetMap ou documento oficial).
 * Nada de coordenadas inventadas e nunca a localização de cidadãos.
 */
export async function MapSection() {
  const places = await listMapPlaces();
  if (places.state === "not_configured") {
    return <StateMessage kind="not_configured" title="Mapa não integrado">A base de dados ainda não foi configurada. Não exibimos pontos ilustrativos.</StateMessage>;
  }
  if (places.state === "error" || places.state === "unavailable") return <StateMessage kind={places.state}>Não foi possível carregar os pontos do mapa.</StateMessage>;
  const rows = places.state === "ok" ? places.data : [];
  const hrefOf = (p: (typeof rows)[number]) => (p.work_id ? `/obras/${p.work_id}` : p.local_topics ? `/acontecendo/${p.local_topics.slug}` : p.kind === "school" ? "/educacao" : null);
  const points: MapPoint[] = rows.map((p) => ({
    id: p.id, name: p.name, kind: p.kind, kindLabel: MAP_KIND_LABEL[p.kind] ?? p.kind, lat: Number(p.latitude), lng: Number(p.longitude),
    href: hrefOf(p), precision: p.location_precision, source: p.coordinates_source,
  }));
  const kinds = ORDER.filter((k) => rows.some((r) => r.kind === k));
  const sorted = [...rows].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.name.localeCompare(b.name));

  return (
    <div className="stack">
      <div className="grid-2">
        <section className="panel stack-sm" aria-labelledby="map-title">
          <div className="panel-head"><div><h2 id="map-title">Mapa da cidade</h2><p>Clique em um ponto para ver o resumo e abrir os detalhes.</p></div></div>
          <div className="map-frame">{points.length ? <LeafletMap points={points} /> : <StateMessage kind="empty">Nenhum ponto publicado.</StateMessage>}</div>
          <ul className="map-legend" aria-label="Legenda">
            {kinds.map((k) => <li key={k}><span className="map-dot" style={{ background: KIND_COLOR[k] }} aria-hidden="true" />{MAP_KIND_LABEL[k]}</li>)}
            <li><span className="map-dot" style={{ background: "#888", opacity: 0.6, width: 16, height: 16 }} aria-hidden="true" />Círculo maior: localização aproximada</li>
          </ul>
        </section>
        <section className="panel" aria-labelledby="pts">
          <div className="panel-head"><div><h2 id="pts">Pontos no mapa</h2><p>A mesma informação do mapa, em lista acessível.</p></div></div>
          {sorted.length === 0 ? <StateMessage kind="empty" compact>Nenhum ponto público publicado.</StateMessage> : (
            <ul className="action-list map-list">
              {sorted.map((p) => {
                const href = hrefOf(p);
                const body = (
                  <>
                    <span className="icon-circle"><Icon name={KIND_ICON[p.kind] ?? "pin"} /></span>
                    <span><strong>{p.name}</strong><small>{MAP_KIND_LABEL[p.kind]}{p.location_precision === "approximate" ? " · localização aproximada" : ""}{p.description ? ` · ${p.description}` : ""}</small></span>
                    {href ? <Icon name="chevronRight" className="chev" /> : <Tag plain>{MAP_KIND_LABEL[p.kind]}</Tag>}
                  </>
                );
                return <li key={p.id}>{href ? <Link className="action-row" href={href}>{body}</Link> : <div className="action-row">{body}</div>}</li>;
              })}
            </ul>
          )}
        </section>
      </div>
      <p className="text-xs muted">
        Base cartográfica e coordenadas: © colaboradores do OpenStreetMap (licença ODbL). Cada ponto informa a origem da coordenada; quando o endereço exato não consta na base, o ponto é marcado como aproximado. A localização de cidadãos nunca é exibida.
      </p>
    </div>
  );
}
