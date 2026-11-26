# Segurança, privacidade e LGPD

Documento técnico. **Não é parecer jurídico.** Pontos que dependem do controlador estão em [pending-decisions.md](pending-decisions.md).

## Autenticação e sessão
- Supabase Auth com `@supabase/ssr`: sessão **em cookies** (nunca `localStorage`). O `proxy.ts` renova a sessão a cada navegação.
- Identidade no servidor via `auth.getClaims()` (valida a assinatura do JWT); `getSession()` nunca é usado para autorizar.
- Mensagens sem enumeração: login responde “E-mail ou senha incorretos”; cadastro e recuperação respondem igual para e-mail existente ou não.
- Senha: mínimo 10 caracteres, letras e números (configure a mesma política no painel do Supabase).
- Callback `/auth/confirm` usa `token_hash` + `verifyOtp`; `next` passa por `safeRedirectPath` (bloqueia URLs absolutas, `//`, `/\`, CR/LF).
- Rate limiting: limites nativos do Supabase Auth + limitador em memória por IP/usuário nas ações sensíveis (login 8/15 min, cadastro 5/15 min, recuperação 5/15 min, registros por hora). Em serverless o limitador é por instância — para limite global use Redis/Upstash ou regras do provedor.
- **Servidores**: sem cadastro público; convite por administrador (`inviteUserByEmail` com chave secreta, somente após `has_global_permission('staff.manage')`). Aceite via `/convite` → RPC `accept_staff_invitation`.
- **MFA para administradores:** recomendado. O Supabase Auth oferece TOTP; a exigência (`staff_members.mfa_required`) está modelada mas **não** foi imposta no código porque depende de política institucional e de testes no projeto real.

## Autorização
- RBAC com escopo (global / secretaria / escola), menor privilégio por padrão — ver [permissions-matrix.md](permissions-matrix.md).
- Ninguém altera os próprios papéis nem o próprio acesso (verificado nas funções do banco).
- Metadados do cadastro (`raw_user_meta_data`) só preenchem nome do perfil de cidadão; nunca papéis.
- Servidor fora do escopo recebe “não encontrado” (o RLS não retorna a linha).

## Proteções na aplicação
- Validação zod em toda Server Action; entradas fora do schema são descartadas.
- CSP por requisição com nonce (`script-src 'self' 'nonce-…' 'strict-dynamic'`), `frame-ancestors 'none'`, `form-action 'self'`, além de HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.
- Server Actions do Next.js já verificam origem (proteção CSRF); formulários usam POST.
- XSS: React escapa conteúdo; nenhum `dangerouslySetInnerHTML` com dado de usuário (só o script de tema, constante).
- Uploads: tipo declarado + **assinatura real** + tamanho; caminho gerado pelo servidor; buckets privados com URL assinada de 60 s; remoção lógica auditável.
- CSV exportado neutraliza fórmulas (`= + - @`) e registra a exportação.
- Chave secreta só em `src/lib/env/server.ts` / `src/lib/supabase/admin.ts`, ambos com `import "server-only"`.

## Classificação de dados
| Classe | Exemplos | Exposição |
|---|---|---|
| Pública | avisos publicados, obras publicadas, escolas públicas, documentos públicos, propostas (nome de exibição) | portal público |
| Interna | notas internas, rascunhos, documentos internos, auditoria | servidores por escopo |
| Privada do cidadão | e-mail, telefone, bairro do perfil, solicitações, anexos, localização | o próprio cidadão e equipe do escopo |
| Restrita | ouvidoria, dados do solicitante LAI | equipe específica |

Fora do escopo inicial: dados clínicos, dados individualizados de estudantes, matrícula online de menores, rotas individuais de transporte escolar.

## Ameaças consideradas (resumo)
| Ameaça | Controle |
|---|---|
| Escalada de privilégio pelo próprio usuário | sem políticas de escrita em vínculos; RPCs recusam `p_user = auth.uid()`; testes negativos |
| Acesso a dados de outro cidadão/secretaria | RLS + testes negativos em `tests/db` |
| Vazamento de nota interna | tabela separada sem política para cidadão |
| Upload malicioso | allowlist de MIME no bucket e no servidor, magic bytes, nome gerado |
| Redirecionamento aberto | `safeRedirectPath` + teste E2E |
| Enumeração de contas | respostas uniformes |
| Abuso/spam | limites por usuário/IP, moderação com denúncia única por conteúdo |
| Adulteração de histórico | auditoria e eventos sem UPDATE/DELETE pela API |

## Operação (a preparar)
- Backups: ativar PITR no Supabase (plano pago) ou backups diários; testar restauração trimestralmente.
- Monitoramento: logs da Vercel e do Supabase; alerta para falhas de Auth e erros 5xx.
- Incidentes: definir responsável, canal e prazo de comunicação à ANPD/titulares com o encarregado.
- Dependências: `npm audit` no CI e atualização mensal.
