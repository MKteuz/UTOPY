import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/layouts/public-page";
import { DataView } from "@/components/feedback/data-state";
import { ButtonLink } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { Icon } from "@/components/ui/icon";
import { REQUEST_KIND_LABEL, type RequestKind } from "@/domain/requests";
import { listActiveCategories, listActiveSchedulableServices } from "@/server/repositories/public-content";

export const metadata: Metadata = { title: "Serviços" };

const NEW_HREF: Record<RequestKind, string> = {
  service_request: "/cidadao/protocolos/novo",
  urban_report: "/cidadao/problemas",
  school_infrastructure: "/cidadao/protocolos/novo?tipo=school_infrastructure",
};

export default async function ServicesPage() {
  const [categories, schedulable] = await Promise.all([listActiveCategories(), listActiveSchedulableServices()]);
  return (
    <PublicPage title="Serviços" crumbs={[{ href: "/servicos", label: "Serviços" }]}
      lead="Catálogo das categorias de atendimento ativadas pela gestão. Cada categoria tem responsável e campos próprios; nenhuma é criada sem cadastro autorizado.">
      <section className="panel" aria-labelledby="cat-title">
        <div className="panel-head"><div><h2 id="cat-title">Solicitações e problemas urbanos</h2><p>Abra pelo portal do cidadão e acompanhe pelo número de protocolo.</p></div></div>
        <DataView result={categories} empty="Nenhuma categoria de atendimento foi ativada até agora. Quando a gestão cadastrar e ativar os serviços, eles aparecerão aqui.">
          {(rows) => (
            <ul className="action-list">
              {rows.map((c) => (
                <li key={c.id}>
                  <Link className="action-row" href={NEW_HREF[c.kind as RequestKind] + (c.kind === "service_request" ? `?categoria=${c.id}` : "")}>
                    <span className="icon-circle"><Icon name={c.kind === "urban_report" ? "pin" : c.kind === "school_infrastructure" ? "school" : "inbox"} /></span>
                    <span><strong>{c.name}</strong><small>{c.description ?? REQUEST_KIND_LABEL[c.kind as RequestKind]}</small></span>
                    <Tag plain>{REQUEST_KIND_LABEL[c.kind as RequestKind]}</Tag>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DataView>
      </section>
      <div className="grid-2-even">
        <section className="panel" aria-labelledby="ag-title">
          <div className="panel-head"><div><h2 id="ag-title">Agendamento</h2><p>Serviços com agenda configurada por servidores autorizados.</p></div></div>
          <DataView result={schedulable} empty="Agendamento indisponível no momento: nenhuma agenda foi configurada.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((s) => (<li key={s.id}><strong>{s.name}</strong>{s.description && <p className="text-sm muted">{s.description}</p>}</li>))}
              </ul>
            )}
          </DataView>
          <div style={{ marginTop: 16 }}><ButtonLink href="/cidadao/agendamentos" variant="secondary">Ver horários disponíveis</ButtonLink></div>
        </section>
        <section className="panel" aria-labelledby="outros-title">
          <div className="panel-head"><div><h2 id="outros-title">Outros canais no Utopy</h2><p>Processos separados, com regras próprias.</p></div></div>
          <ul className="action-list">
            <li><Link className="action-row" href="/cidadao/acesso-informacao"><span className="icon-circle"><Icon name="scale" /></span><span><strong>Acesso à informação (LAI / e-SIC)</strong><small>Pedido de informação pública</small></span><Icon name="chevronRight" className="chev" /></Link></li>
            <li><Link className="action-row" href="/cidadao/participacao"><span className="icon-circle"><Icon name="bulb" /></span><span><strong>Propostas da comunidade</strong><small>Ideias para a cidade, com apoio e comentários</small></span><Icon name="chevronRight" className="chev" /></Link></li>
          </ul>
        </section>
      </div>
    </PublicPage>
  );
}
