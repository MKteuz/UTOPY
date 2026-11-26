# Matriz de permissões

Fonte da verdade: tabelas `roles`, `permissions`, `role_permissions` (migration 0007). Espelho em `src/domain/permissions.ts`; o teste `tests/unit/domain.test.ts` garante a paridade.

## Papéis

| Papel | Chave | Escopo |
|---|---|---|
| Administrador geral | `admin` | global |
| Gestor de secretaria/departamento | `department_manager` | secretaria/departamento |
| Atendimento | `service_desk` | secretaria/departamento |
| Ouvidoria | `ombudsman` | global |
| Obras e infraestrutura | `works_infrastructure` | secretaria/departamento |
| Auditoria/controladoria | `auditor` | global |
| Comunicação institucional | `communication` | global |
| Secretaria de Educação | `education_secretariat` | secretaria/departamento |
| Direção escolar | `school_director` | escola |
| Coordenação escolar | `school_coordinator` | escola |
| Transporte escolar | `school_transport` | secretaria/departamento |

## Permissões por papel

| Permissão | `admin` | `department_manager` | `service_desk` | `ombudsman` | `works_infrastructure` | `auditor` | `communication` | `education_secretariat` | `school_director` | `school_coordinator` | `school_transport` |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| `requests.read` | ● | ● | ● |  | ● |  |  | ● | ● |  |  |
| `requests.triage` | ● | ● | ● |  |  |  |  |  |  |  |  |
| `requests.assign` | ● | ● | ● |  |  |  |  |  |  |  |  |
| `requests.respond` | ● | ● | ● |  | ● |  |  | ● |  |  |  |
| `requests.change_status` | ● | ● | ● |  | ● |  |  | ● |  |  |  |
| `requests.internal_notes` | ● | ● | ● |  | ● |  |  | ● | ● |  |  |
| `ombudsman.read` | ● |  |  | ● |  |  |  |  |  |  |  |
| `ombudsman.handle` | ● |  |  | ● |  |  |  |  |  |  |  |
| `information_requests.read` | ● |  |  | ● |  |  |  |  |  |  |  |
| `information_requests.handle` | ● |  |  | ● |  |  |  |  |  |  |  |
| `appointments.manage` | ● | ● |  |  |  |  |  |  |  |  |  |
| `works.manage` | ● |  |  |  | ● |  |  |  |  |  |  |
| `works.publish` | ● |  |  |  |  |  |  |  |  |  |  |
| `notices.draft` | ● | ● |  |  |  |  | ● | ● |  |  |  |
| `notices.approve` | ● |  |  |  |  |  | ● |  |  |  |  |
| `education.manage` | ● |  |  |  |  |  |  | ● | ● | ● |  |
| `education.publish` | ● |  |  |  |  |  |  | ● |  |  |  |
| `school_transport.manage` | ● |  |  |  |  |  |  | ● |  |  | ● |
| `documents.manage` | ● | ● |  |  |  |  |  |  |  |  |  |
| `documents.publish` | ● |  |  |  |  |  | ● |  |  |  |  |
| `participation.moderate` | ● |  |  |  |  |  | ● |  |  |  |  |
| `polls.manage` | ● |  |  |  |  |  | ● |  |  |  |  |
| `citizens.approve` | ● |  |  |  |  |  |  |  |  |  |  |
| `staff.manage` | ● |  |  |  |  |  |  |  |  |  |  |
| `permissions.manage` | ● |  |  |  |  |  |  |  |  |  |  |
| `audit.read` | ● |  |  |  |  | ● |  |  |  |  |  |
| `reports.read` | ● | ● |  |  |  | ● |  | ● |  |  |  |
| `reports.export` | ● |  |  |  |  |  |  |  |  |  |  |
| `settings.manage` | ● |  |  |  |  |  |  |  |  |  |  |

## Regras de escopo (`public.has_permission(perm, dept, school)`)

- Atribuição **global** (sem departamento/escola) vale para qualquer registro.
- Atribuição de **departamento** vale para registros daquele departamento e das escolas vinculadas a ele.
- Atribuição de **escola** vale somente para aquela escola.
- Registro sem departamento só é alcançado por atribuição global.
- `has_any_permission` serve apenas para montar menus — nunca libera registros.

## Por tabela (resumo)

| Tabela | Ler | Criar | Atualizar | Excluir |
|---|---|---|---|---|
| `profiles` | próprio; `citizens.approve` global | trigger de cadastro | próprio (campos pessoais); situação só `citizens.approve` | cascata do Auth |
| `staff_members` | próprio; `staff.manage`/`audit.read` global | somente servidor (chave secreta) após checar `staff.manage` | RPC `set_staff_status` (não a si mesmo) | — |
| `staff_role_assignments` | próprio; `permissions.manage`/`audit.read` | RPC `grant_staff_role` (não a si mesmo) | RPC `revoke_staff_role` | — |
| `service_requests` | dono; `requests.read` no escopo | cidadão ativo (rascunho) | dono só em rascunho; demais via RPC | dono, só rascunho |
| `service_request_internal_notes` | `requests.internal_notes` no escopo | idem | — | — |
| `service_request_messages` | dono; `requests.read` no escopo | dono (cidadão); `requests.respond` (equipe) | — | — |
| `information_requests` | solicitante; `information_requests.read` | RPC (cidadão ativo) | RPC `respond_information_request` | — |
| `ombudsman_reports` | autor; `ombudsman.read` global | RPC | `ombudsman.handle` (só `status`) | — |
| `appointments` | dono; `appointments.manage` no escopo | RPC `book_appointment` | RPCs de cancelamento/reagendamento | — |
| `proposals` / `proposal_comments` | público (não ocultos); autor; moderação | cidadão ativo | autor (conteúdo) / moderação | lógica (`deleted_at`) |
| `notices` | público se publicado; autor; aprovadores | `notices.draft` | autor em rascunho; RPC `review_notice` | — |
| `works`, `documents`, `education_posts`, `school_calendar_events` | público se publicado; equipe do escopo | permissão de gestão do escopo; publicar exige permissão de publicação | idem | idem |
| `audit_log` | `audit.read` global | somente funções do banco | nunca | nunca |
