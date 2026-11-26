import Link from "next/link";
import { ActionRow, PageIntro, Panel, StatTile } from "@/components/data-display";
import { Tag } from "@/components/ui/tag";
import { Icon } from "@/components/ui/icon";
import { ROLE_DEFINITIONS } from "@/domain/permissions";
import { can, requireStaff } from "@/server/auth/guards";
import { displayName } from "@/server/auth/session";
import { runCount } from "@/server/repositories/query";

export default async function ManagementHome() {
  const guard = await requireStaff("/gestao");
  if (!guard.ok) return null;
  const v = guard.viewer;
  const readsRequests = can(v, "requests.read");
  const [open, triage, waiting, unassigned, review, reports, departments, activeCategories] = await Promise.all([
    readsRequests ? runCount((db) => db.from("service_requests").select("id", { count: "exact", head: true }).not("status", "in", "(draft,closed,rejected,cancelled)")) : null,
    readsRequests ? runCount((db) => db.from("service_requests").select("id", { count: "exact", head: true }).eq("status", "submitted")) : null,
    readsRequests ? runCount((db) => db.from("service_requests").select("id", { count: "exact", head: true }).eq("status", "waiting_citizen")) : null,
    readsRequests ? runCount((db) => db.from("service_requests").select("id", { count: "exact", head: true }).not("status", "in", "(draft,closed,rejected,cancelled)").is("assigned_to", null)) : null,
    can(v, "notices.approve") ? runCount((db) => db.from("notices").select("id", { count: "exact", head: true }).eq("status", "in_review")) : null,
    can(v, "participation.moderate") ? runCount((db) => db.from("content_reports").select("id", { count: "exact", head: true }).eq("status", "open")) : null,
    can(v, "settings.manage") ? runCount((db) => db.from("departments").select("id", { count: "exact", head: true })) : null,
    can(v, "settings.manage") ? runCount((db) => db.from("service_categories").select("id", { count: "exact", head: true }).eq("is_active", true)) : null,
  ]);
  const setup = [
    departments && departments.state === "ok" && departments.data === 0 ? { href: "/gestao/configuracoes", text: "Cadastrar secretarias e departamentos (com fonte oficial)" } : null,
    activeCategories && activeCategories.state === "ok" && activeCategories.data === 0 ? { href: "/gestao/configuracoes", text: "Criar e ativar categorias de atendimento" } : null,
  ].filter(Boolean) as { href: string; text: string }[];

  return (
    <>
      <PageIntro eyebrow="Painel operacional" title={`Bom trabalho, ${displayName(v).split(" ")[0]}`}
        description="Indicadores calculados a partir dos registros do seu escopo. Sem registros, os valores são zero — nunca estimativas." />
      {setup.length > 0 && (
        <Panel title="Configuração inicial" description="Itens necessários antes de abrir o atendimento ao público." tone="muted">
          <ul className="action-list">{setup.map((s) => (<ActionRow key={s.text} href={s.href} icon="settings" title={s.text} />))}</ul>
        </Panel>
      )}
      {readsRequests && open && triage && waiting && unassigned && (
        <div className="stats">
          <StatTile icon="inbox" label="Solicitações em aberto" result={open} href="/gestao/atendimento" />
          <StatTile icon="filter" label="Aguardando triagem" result={triage} href="/gestao/atendimento?situacao=submitted" />
          <StatTile icon="user" label="Sem responsável" result={unassigned} href="/gestao/atendimento?responsavel=ninguem" />
          <StatTile icon="clock" label="Aguardando cidadão" result={waiting} href="/gestao/atendimento?situacao=waiting_citizen" />
        </div>
      )}
      <div className="grid-2">
        <Panel title="Pendências" description="O que precisa da sua ação agora.">
          <ul className="action-list">
            {readsRequests && <ActionRow href="/gestao/atendimento?responsavel=eu" icon="inbox" title="Minha fila" description="Solicitações atribuídas a você" />}
            {review && <ActionRow href="/gestao/comunicacao" icon="megaphone" title="Avisos em revisão" description={review.state === "ok" ? `${review.data} aguardando aprovação` : "Consultar"} />}
            {reports && <ActionRow href="/gestao/participacao" icon="flag" title="Denúncias abertas" description={reports.state === "ok" ? `${reports.data} para moderar` : "Consultar"} />}
            {!readsRequests && !review && !reports && <p className="text-sm muted">Nenhuma fila associada aos seus papéis.</p>}
          </ul>
        </Panel>
        <Panel title="Seus papéis" description="Atribuídos por administrador. Você não pode alterá-los.">
          <ul className="divider-list">
            {v.staff!.assignments.length ? v.staff!.assignments.map((a, i) => (
              <li key={i} className="row-between"><span className="text-sm"><strong>{ROLE_DEFINITIONS[a.role].label}</strong></span><Tag plain>{a.departmentId ? "Departamento" : a.schoolId ? "Escola" : "Global"}</Tag></li>
            )) : <li className="text-sm muted">Nenhum papel atribuído. Peça ao administrador.</li>}
          </ul>
          <p className="text-xs muted" style={{ marginTop: 12 }}><Icon name="shield" size="sm" /> Cada registro é filtrado pelo banco conforme o escopo do papel.</p>
          {can(v, "audit.read") && <Link className="btn btn-quiet btn-sm" href="/gestao/auditoria" style={{ marginTop: 8 }}>Ver auditoria</Link>}
        </Panel>
      </div>
    </>
  );
}
