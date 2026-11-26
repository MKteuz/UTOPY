import Link from "next/link";
import { StateMessage } from "@/components/feedback/data-state";
import { Icon } from "@/components/ui/icon";
import { Tag } from "@/components/ui/tag";
import { LOCATION_PRECISION_LABEL, type LocationPrecision } from "@/domain/requests";
import { listPublicSchools, listPublishedWorks } from "@/server/repositories/public-content";

type Point = { id: string; kind: "Obra" | "Escola"; title: string; href: string; precision: string; place: string | null };

/**
 * O protótipo usava uma cidade esquemática fictícia (coordenadas ~0,0). Ela foi REMOVIDA.
 * O mapa interativo só será ativado com base cartográfica verificada, licença e atribuição
 * (ver docs/pending-decisions.md). Até lá, a lista acessível é a forma de consulta.
 */
export async function MapSection() {
  const [works, schools] = await Promise.all([listPublishedWorks(), listPublicSchools()]);
  if (works.state === "not_configured") {
    return <StateMessage kind="not_configured" title="Mapa não integrado">A base de dados e a fonte cartográfica ainda não foram configuradas. Não exibimos pontos ilustrativos.</StateMessage>;
  }
  const points: Point[] = [
    ...(works.state === "ok" ? works.data.filter((w) => w.latitude !== null).map((w) => ({ id: w.id, kind: "Obra" as const, title: w.title, href: `/obras/${w.id}`, precision: w.location_precision, place: w.location_text })) : []),
    ...(schools.state === "ok" ? schools.data.filter((s) => s.latitude !== null).map((s) => ({ id: s.id, kind: "Escola" as const, title: s.name, href: "/educacao", precision: "exact", place: s.address })) : []),
  ];
  return (
    <div className="grid-2">
      <section className="panel stack" aria-labelledby="map-state">
        <div className="state" data-kind="not_configured" style={{ minHeight: 320, alignContent: "center", justifyItems: "center", textAlign: "center" }}>
          <span className="icon-circle icon-circle-lg"><Icon name="map" size="lg" /></span>
          <h3 id="map-state">Mapa interativo desativado</h3>
          <p>A base cartográfica oficial e as condições de uso (licença e atribuição) ainda não foram definidas. Use a lista de pontos ao lado — ela contém as mesmas informações.</p>
        </div>
      </section>
      <section className="panel" aria-labelledby="pts">
        <div className="panel-head"><div><h2 id="pts">Pontos com localização confirmada</h2><p>Obras publicadas e escolas com cadastro verificado.</p></div></div>
        {points.length === 0 ? (
          <StateMessage kind="empty" compact>Nenhum ponto público com localização confirmada.</StateMessage>
        ) : (
          <ul className="action-list">
            {points.map((p) => (
              <li key={`${p.kind}-${p.id}`}>
                <Link className="action-row" href={p.href}>
                  <span className="icon-circle"><Icon name={p.kind === "Obra" ? "crane" : "school"} /></span>
                  <span><strong>{p.title}</strong><small>{p.place ?? "Endereço não informado"} · {LOCATION_PRECISION_LABEL[p.precision as LocationPrecision]}</small></span>
                  <Tag plain>{p.kind}</Tag>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
