# Testes

| Comando | O que cobre | Resultado nesta entrega |
|---|---|---|
| `npm run typecheck` | TypeScript estrito | sem erros |
| `npm run lint` | ESLint (Next core-web-vitals, TS, React Compiler rules, jsx-a11y) | sem erros/avisos |
| `npm test` | 32 testes unitários: validações, estados, permissões, paridade TS×migration, redirect seguro, arquivos, rate limit, formatação | passando |
| `npm run test:db` | 25 testes em Postgres 16: migrations aplicam; RLS e RPCs, incluindo cenários negados e paridade da máquina de estados | passando |
| `npm run test:e2e` | 50 testes Playwright (desktop 1440 + Pixel 7): 19 rotas em claro/escuro sem rolagem horizontal, sem erros de console, axe WCAG 2.2 AA; tema persistente; portais sem sessão simulada; redirect aberto; teclado; cabeçalhos | passando |
| `npm run build` | build de produção (70 rotas) | passando |

## Banco de teste
`npm run test:db` precisa de um Postgres acessível (padrão `postgres://postgres:postgres@127.0.0.1:5432`, altere com `TEST_DATABASE_URL`). O teste cria e descarta o banco `utopy_rls_test`. Fixtures existem somente nele.

## O que ainda não é testado
- Fluxos autenticados ponta a ponta (cadastro → e-mail → protocolo → resposta da equipe) contra um Supabase real. Sugestão: projeto Supabase de teste + usuários semeados só nesse projeto + specs Playwright em `tests/e2e/auth.spec.ts`.
- Leitores de tela reais e testes com pessoas usuárias.
