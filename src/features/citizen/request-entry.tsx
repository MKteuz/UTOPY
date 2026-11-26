import Link from "next/link";
import { PageIntro } from "@/components/data-display";
import { StateMessage } from "@/components/feedback/data-state";
import { Icon } from "@/components/ui/icon";
import { REQUEST_KIND_LABEL, type RequestKind } from "@/domain/requests";
import { listActiveCategories, getInstitutionalSettings } from "@/server/repositories/public-content";
import { listSchoolsForRequests } from "@/server/repositories/citizen";
import { NewRequestForm } from "./new-request-form";

export async function RequestEntry({ kind, preselected, title, description, showKindSwitch }: {
  kind: RequestKind; preselected?: string; title: string; description: string; showKindSwitch?: boolean;
}) {
  const [categories, schools, settings] = await Promise.all([listActiveCategories(kind), kind === "school_infrastructure" ? listSchoolsForRequests() : Promise.resolve(null), getInstitutionalSettings()]);
  return (
    <>
      <PageIntro title={title} description={description} />
      {showKindSwitch && (
        <nav className="segmented" aria-label="Tipo de solicitação">
          {(["service_request", "urban_report", "school_infrastructure"] as RequestKind[]).map((k) => (
            <Link key={k} href={k === "urban_report" ? "/cidadao/problemas" : `/cidadao/protocolos/novo${k === "school_infrastructure" ? "?tipo=school_infrastructure" : ""}`} aria-current={k === kind ? "page" : undefined}>{REQUEST_KIND_LABEL[k]}</Link>
          ))}
          <Link href="/cidadao/ouvidoria">Ouvidoria</Link>
          <Link href="/cidadao/acesso-informacao">Acesso à informação</Link>
        </nav>
      )}
      {categories.state === "ok" ? (
        <NewRequestForm categories={categories.data} schools={schools?.state === "ok" ? schools.data : []} kind={kind} preselected={preselected}
          channelAuthorized={settings.state === "ok" && settings.data.channel_authorized} />
      ) : categories.state === "empty" ? (
        <StateMessage kind="unavailable" title="Nenhum serviço disponível para este tipo"
          action={<Link className="btn btn-secondary btn-sm" href="/servicos"><Icon name="list" size="sm" />Ver catálogo</Link>}>
          A gestão ainda não ativou categorias de {REQUEST_KIND_LABEL[kind].toLowerCase()}. Sem categoria configurada não há responsável definido, então o registro não é aberto.
        </StateMessage>
      ) : <StateMessage kind={categories.state} />}
    </>
  );
}
