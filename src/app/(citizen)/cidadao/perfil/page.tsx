import { PageIntro, Panel } from "@/components/data-display";
import { ActionForm } from "@/components/ui/action-form";
import { TextField, Toggle } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { CITIZEN_STATUS_LABEL } from "@/domain/status";
import { formatDate } from "@/lib/formatting";
import { updatePreferencesAction, updateProfileAction } from "@/server/actions/citizen";
import { requireCitizen } from "@/server/auth/guards";
import { getNotificationPreferences } from "@/server/repositories/citizen";

export default async function ProfilePage() {
  const guard = await requireCitizen("/cidadao/perfil");
  if (!guard.ok) return null;
  const p = guard.viewer.profile;
  const prefs = await getNotificationPreferences();
  const pr = prefs.state === "ok" ? prefs.data : { email_requests: true, email_appointments: true, email_notices: false };
  return (
    <>
      <PageIntro title="Perfil e privacidade" description="Seus dados pessoais nunca aparecem publicamente. Em propostas e comentários, só o nome de exibição." />
      <div className="grid-2">
        <Panel title="Dados pessoais">
          <ActionForm action={updateProfileAction}>
            <TextField id="fullName" name="fullName" label="Nome completo" defaultValue={p?.full_name ?? ""} autoComplete="name" />
            <TextField id="displayName" name="displayName" label="Nome de exibição" optional defaultValue={p?.display_name ?? ""} maxLength={60} hint="Usado em propostas e comentários. Se vazio, usamos seu primeiro nome." />
            <TextField id="phone" name="phone" label="Telefone" optional type="tel" defaultValue={p?.phone ?? ""} autoComplete="tel" hint="Visível somente para a equipe que atender suas solicitações." />
            <TextField id="neighborhood" name="neighborhood" label="Bairro" optional defaultValue={p?.neighborhood ?? ""} />
            <div><SubmitButton pendingLabel="Salvando…">Salvar dados</SubmitButton></div>
          </ActionForm>
        </Panel>
        <div className="stack" style={{ gap: 12 }}>
          <Panel title="Conta">
            <dl className="meta-list">
              <div><dt>E-mail</dt><dd>{guard.viewer.email ?? "—"}</dd></div>
              <div><dt>Situação</dt><dd><Tag tone="success">{CITIZEN_STATUS_LABEL[p?.citizen_status ?? "active"]}</Tag></dd></div>
              {p?.created_at && <div><dt>Conta criada em</dt><dd>{formatDate(p.created_at)}</dd></div>}
            </dl>
            <p className="text-sm" style={{ marginTop: 16 }}><a className="link" href="/recuperar-senha">Alterar senha</a></p>
          </Panel>
          <Panel title="Notificações por e-mail" description="Os avisos dentro do Utopy sempre funcionam. O envio por e-mail depende de um provedor ainda não configurado.">
            <ActionForm action={updatePreferencesAction}>
              <Toggle name="email_requests" label="Mudanças nos meus protocolos" defaultChecked={pr.email_requests} />
              <Toggle name="email_appointments" label="Lembretes de agendamento" defaultChecked={pr.email_appointments} />
              <Toggle name="email_notices" label="Novos comunicados públicos" defaultChecked={pr.email_notices} />
              <div><SubmitButton variant="secondary" pendingLabel="Salvando…">Salvar preferências</SubmitButton></div>
            </ActionForm>
          </Panel>
          <Panel title="Seus direitos" tone="muted">
            <p className="text-sm">Pedidos de acesso, correção ou exclusão de dados serão atendidos conforme procedimento a ser definido pelo controlador dos dados (LGPD). Veja o <a className="link" href="/privacidade">aviso de privacidade</a>.</p>
          </Panel>
        </div>
      </div>
    </>
  );
}
