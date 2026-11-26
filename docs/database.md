# Banco de dados

Migrations em `supabase/migrations` (aplicar em ordem):

| Arquivo | Conteúdo |
|---|---|
| `…0100_foundation` | configuração institucional, departamentos, escolas, perfis, papéis/permissões, servidores e atribuições com escopo, auditoria, funções `has_permission`, `has_global_permission`, `has_any_permission`, `is_active_citizen`, RPCs de equipe (`grant_staff_role`, `revoke_staff_role`, `set_staff_status`, `accept_staff_invitation`), trigger de perfil no cadastro |
| `…0200_service_requests` | categorias, solicitações (3 naturezas), eventos, mensagens, notas internas (tabela separada), anexos; máquina de estados `request_transition_allowed`; RPCs `submit_service_request` (gera protocolo), `transition_service_request`, `assign_service_request`, `set_service_request_priority` |
| `…0300_information_and_ombudsman` | LAI/e-SIC e ouvidoria, processos e numerações próprias (`LAI-AAAA-nnnnn`, `OUV-AAAA-nnnnn`); prazos como campos configuráveis vazios |
| `…0400_appointments` | unidades, serviços agendáveis, horários, reservas; **índice único parcial impede dupla reserva**; `book_appointment` com `FOR UPDATE`; cancelamento/reagendamento atômicos |
| `…0500_participation` | temas, propostas, comentários (1 nível de resposta), apoios (PK composta = 1 por pessoa), denúncias, moderação, enquetes (voto único), visão `public_proposals` sem dados pessoais |
| `…0600_public_information` | fontes de dados e sincronizações, avisos com aprovação por outra pessoa (`check approved_by <> author_id`), obras (percentual exige critério e fonte), documentos, calendário e publicações escolares, informação de saúde/transporte, notificações |
| `…0700_storage_governance` | buckets e políticas de Storage, privilégios por coluna, auditoria genérica de cadastros, catálogo de papéis/permissões, `log_report_export` |

`supabase/seed.sql`: apenas temas de participação (catálogo). **Nenhuma pessoa, escola, obra, serviço, horário ou protocolo é criado.**

## Integridade garantida no banco

- Estado/protocolo/prioridade/atribuição não mudam por UPDATE direto: trigger `guard_service_request_update` (roda como invoker; dentro das RPCs `security definer` a escrita é confiável) + privilégios por coluna.
- Protocolo só existe após `submit_service_request` (`check (status = 'draft' or protocol_number is not null)`).
- Apoio único, voto único, uma reserva ativa por vaga e por cidadão no mesmo horário.
- Autor não aprova o próprio aviso. Percentual de obra exige critério e fonte. Escola exige fonte.
- Auditoria e históricos: sem UPDATE/DELETE pela API.

## Storage

| Bucket | Público | Tipos | Limite | Regra |
|---|---|---|---|---|
| `request-attachments` | não | JPG, PNG, WebP, PDF | 10 MB | caminho `<request_id>/<uuid>.<ext>`; leitura pelo dono ou servidor do escopo; URL assinada de 60 s via `/api/anexos` |
| `internal-documents` | não | PDF, imagens, CSV | 25 MB | servidores ativos |
| `public-documents` | sim | PDF, CSV | 25 MB | envio só com permissão de publicação |
| `public-media` | sim | imagens | 5 MB | idem |

O servidor também valida a **assinatura real do arquivo** (magic bytes) antes do upload.

## Testes

`tests/db/rls.test.ts` aplica todas as migrations sobre um Postgres 16 com um *shim* mínimo do Supabase (`tests/db/supabase-shim.sql`: papéis `anon/authenticated/service_role`, `auth.uid()`, `storage.objects`). 25 cenários, incluindo negativos. O shim **não** é o Supabase real: valida SQL e políticas, não o PostgREST nem o Auth.
