import { PageIntro, Panel } from "@/components/data-display";
import { DataView } from "@/components/feedback/data-state";
import { Alert } from "@/components/feedback/alert";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextField, Toggle } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { REQUEST_KIND_LABEL, type RequestKind } from "@/domain/requests";
import { isSupabaseConfigured } from "@/lib/env/public";
import { createCategoryAction, createDataSourceAction, createDepartmentAction, toggleCategoryAction, updateInstitutionalSettingsAction } from "@/server/actions/staff";
import { requireStaff } from "@/server/auth/guards";
import { getInstitutionalSettings, listDataSources } from "@/server/repositories/public-content";
import { listAllCategories, listDepartments } from "@/server/repositories/staff";

export default async function SettingsPage() {
  const guard = await requireStaff("/gestao/configuracoes", "settings.manage");
  if (!guard.ok) return null;
  const [settings, departments, categories, sources] = await Promise.all([getInstitutionalSettings(), listDepartments(), listAllCategories(), listDataSources()]);
  const s = settings.state === "ok" ? settings.data : null;
  const deptOptions = departments.state === "ok" ? departments.data.map((d) => ({ value: d.id, label: d.name })) : [];
  return (
    <>
      <PageIntro title="Configurações" description="Parâmetros institucionais, estrutura organizacional, categorias e fontes de dados. Toda alteração é auditada." />
      <div className="grid-2-even">
        <Panel title="Situação institucional">
          <Alert tone="warning">Marque o canal como autorizado SOMENTE após ato formal do município. Isso muda os textos do portal sobre a natureza oficial do serviço.</Alert>
          <ActionForm action={updateInstitutionalSettingsAction}>
            <Toggle name="channelAuthorized" label="Canal autorizado pela prefeitura" defaultChecked={s?.channel_authorized} />
            <TextField id="authorizationReference" name="authorizationReference" label="Referência do ato de autorização" optional defaultValue={s?.authorization_reference ?? ""} maxLength={300} />
            <Toggle name="citizenRequiresApproval" label="Novas contas de cidadão exigem aprovação" description="Quando ativo, contas novas ficam “aguardando aprovação”." defaultChecked={s?.citizen_requires_approval} />
            <div><SubmitButton>Salvar</SubmitButton></div>
          </ActionForm>
        </Panel>
        <Panel title="Integrações">
          <ul className="divider-list text-sm">
            <li className="row-between"><span>Supabase (banco, Auth, Storage)</span><Tag tone={isSupabaseConfigured() ? "success" : "warning"}>{isSupabaseConfigured() ? "Conectado" : "Pendente"}</Tag></li>
            <li className="row-between"><span>Envio de e-mails transacionais</span><Tag>Provedor não configurado</Tag></li>
            <li className="row-between"><span>Login gov.br</span><Tag>Não integrado</Tag></li>
            <li className="row-between"><span>Base cartográfica</span><Tag>Não integrado</Tag></li>
          </ul>
        </Panel>
      </div>
      <div className="grid-2-even">
        <Panel title="Secretarias e departamentos">
          <DataView result={departments} empty="Nenhum departamento cadastrado." compact>
            {(rows) => (<ul className="divider-list">{rows.map((d) => (<li key={d.id} className="row-between"><span className="text-sm"><strong>{d.name}</strong> <span className="muted">/{d.slug}</span></span><Tag tone={d.is_active ? "success" : "neutral"}>{d.is_active ? "Ativo" : "Inativo"}</Tag></li>))}</ul>)}
          </DataView>
          <details style={{ marginTop: 16 }}><summary className="btn btn-outline btn-sm">Novo departamento</summary>
            <ActionForm action={createDepartmentAction} resetOnSuccess>
              <TextField id="d-name" name="name" label="Nome oficial" maxLength={120} />
              <TextField id="d-slug" name="slug" label="Identificador" maxLength={60} hint="Ex.: secretaria-educacao" />
              <SelectField id="d-kind" name="kind" label="Tipo" options={[{ value: "secretariat", label: "Secretaria" }, { value: "department", label: "Departamento" }, { value: "unit", label: "Unidade" }]} />
              <TextField id="d-src" name="sourceReference" label="Fonte (organograma/lei)" maxLength={300} />
              <div><SubmitButton size="sm">Cadastrar</SubmitButton></div>
            </ActionForm>
          </details>
        </Panel>
        <Panel title="Categorias de atendimento">
          <DataView result={categories} empty="Nenhuma categoria cadastrada." compact>
            {(rows) => (
              <ul className="divider-list">
                {rows.map((c) => (
                  <li key={c.id} className="row-between">
                    <span className="text-sm"><strong>{c.name}</strong><span className="muted" style={{ display: "block" }}>{REQUEST_KIND_LABEL[c.kind as RequestKind]} · {c.departments?.name ?? "sem departamento"}</span></span>
                    <form action={toggleCategoryAction} className="row"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="active" value={String(!c.is_active)} />
                      <Tag tone={c.is_active ? "success" : "neutral"}>{c.is_active ? "Ativa" : "Inativa"}</Tag><SubmitButton variant="quiet" size="sm">{c.is_active ? "Desativar" : "Ativar"}</SubmitButton></form>
                  </li>
                ))}
              </ul>
            )}
          </DataView>
          {deptOptions.length > 0 && (
            <details style={{ marginTop: 16 }}><summary className="btn btn-outline btn-sm">Nova categoria</summary>
              <ActionForm action={createCategoryAction} resetOnSuccess>
                <SelectField id="c-kind" name="kind" label="Tipo" options={Object.entries(REQUEST_KIND_LABEL).map(([value, label]) => ({ value, label }))} />
                <TextField id="c-name" name="name" label="Nome" maxLength={100} />
                <TextField id="c-desc" name="description" label="Descrição" optional maxLength={500} />
                <SelectField id="c-dep" name="departmentId" label="Departamento responsável" options={deptOptions} />
                <div><SubmitButton size="sm">Criar categoria</SubmitButton></div>
              </ActionForm>
            </details>
          )}
        </Panel>
      </div>
      <Panel title="Fontes de dados" description="Estratégia mista: API autorizada ou atualização manual. Nenhuma fonte é marcada como ativa sem integração real.">
        <div className="grid-2-even">
          <DataView result={sources} empty="Nenhuma fonte registrada." compact>
            {(rows) => (<ul className="divider-list">{rows.map((f) => (<li key={f.id} className="row-between"><span className="text-sm"><strong>{f.name}</strong><span className="muted" style={{ display: "block" }}>{f.institution} · {f.method}</span></span><Tag tone={f.status === "active" ? "success" : "warning"}>{f.status === "active" ? "Ativa" : "Não integrada"}</Tag></li>))}</ul>)}
          </DataView>
          <ActionForm action={createDataSourceAction} resetOnSuccess>
            <TextField id="f-name" name="name" label="Nome da fonte" maxLength={120} />
            <TextField id="f-inst" name="institution" label="Instituição responsável" maxLength={160} />
            <SelectField id="f-method" name="method" label="Método" options={[{ value: "manual", label: "Atualização manual" }, { value: "api", label: "API" }, { value: "file_import", label: "Importação de arquivo" }]} />
            <TextField id="f-ref" name="endpointReference" label="Referência documental" optional maxLength={300} hint="Nunca registre credenciais aqui." />
            <TextField id="f-freq" name="updateFrequency" label="Frequência desejada" optional maxLength={80} />
            <div><SubmitButton size="sm">Registrar fonte</SubmitButton></div>
          </ActionForm>
        </div>
      </Panel>
    </>
  );
}
