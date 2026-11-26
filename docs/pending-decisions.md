# Decisões e credenciais pendentes

A preparação técnica não depende destes pontos, mas a **operação oficial** depende. Cada item indica onde o sistema já está preparado para receber a decisão.

## Credenciais e contas (responsável pelo projeto)
| Item | Onde entra |
|---|---|
| Projeto Supabase (URL, chave publicável, chave secreta) | `.env` / Vercel — ver setup-supabase.md |
| Conta e projeto na Vercel, domínio | deploy-vercel.md |
| SMTP para e-mails de Auth e notificações | Supabase → SMTP; provedor de notificações ainda não implementado |
| Primeiro administrador | setup-supabase.md, passo 6 |
| Base cartográfica (provedor, licença, atribuição) | `src/features/map/map-section.tsx` (mapa desativado até lá) |

## Decisões institucionais (prefeitura / controlador / jurídico)
| Decisão | Estado no sistema |
|---|---|
| Autorização para operar como canal municipal | `institutional_settings.channel_authorized = false`; muda textos ao ativar, exige referência do ato |
| Responsáveis formais por secretaria | cadastrar departamentos e atribuir papéis com escopo |
| Fluxos e estados oficiais de protocolo | máquina de estados genérica em `request_transition_allowed`; ajustar após definição |
| Prazos, prioridades e escalonamento | campo `priority` sem regra automática; nenhum SLA exibido |
| Procedimentos da ouvidoria | fluxo restrito pronto; etapas oficiais pendentes |
| LAI/e-SIC: prazos, prorrogações, recursos, autoridade | `information_requests.due_at` vazio; nenhuma orientação jurídica exibida |
| Serviços e agendas agendáveis, regras de cancelamento | serviços nascem inativos; `cancellation_min_hours` nulo = “não definido” |
| Escolas, calendário, transporte e alimentação escolar oficiais | cadastro com fonte obrigatória; nada pré-carregado |
| Informações de saúde e transporte público publicáveis | `public_info_entries` com fonte e verificação |
| Fontes oficiais/APIs e autorização de acesso | `data_sources` com status “não integrada” |
| Política de publicação de obras e documentos | permissões `works.publish` / `documents.publish` |
| Política de moderação | regras da comunidade em `/termos`; moderação com justificativa |
| Controlador, operador, encarregado (DPO); base legal; retenção; direitos do titular | `/privacidade` marcada como minuta |
| Tratamento de dados de crianças e adolescentes | fora do escopo inicial por desenho |
| Quem aprova comunicados | `notices.approve` (regra dos quatro olhos no banco) |
| Exigência de MFA para administradores | `staff_members.mfa_required` modelado, não imposto |
| Login gov.br | não integrado; depende de credenciamento oficial |
| Aprovação prévia de contas de cidadão | chave `citizen_requires_approval` (desligada) |

## Limitações técnicas conhecidas
- Notificações por e-mail/push: preferências salvas, envio **não** implementado (sem provedor).
- Limitador de tentativas é em memória (por instância).
- Tipos do banco não gerados (`supabase gen types`) — consultas usam tipos manuais.
- Edição de propostas/comentários pelo autor é permitida pelo banco, mas a interface oferece só exclusão.
- Relatórios: agregados por situação/tipo/departamento; PDF não implementado (CSV sim).
- Fluxos autenticados não foram testados ponta a ponta contra um Supabase real.
