# Arquitetura

## Decisão: rewrite

O protótipo (Artifact: HTML + CSS + módulos JS, sem backend) foi reconstruído. Preservado: identidade oliva/sálvia, tipografia (Outfit, Public Sans, Schibsted Grotesk), marca “U com ponto”, ícones de traço fino, fluxo de criação de ideia (título → categoria → problema/proposta → local → revisão), limites de texto (10–90 / 30–600), aviso de saúde, apoio/comentário, separação obras × propostas, filosofia de acessibilidade.
Removido: dados demonstrativos (`demo-data.js`), contadores fictícios, cidade esquemática em coordenadas ~0,0, painel financeiro fictício, “pré-visualização da área logada”, login cenográfico, dependência de CDN (fontes agora self-hosted; MapLibre/Three.js removidos até haver base cartográfica oficial).

## Camadas

```
src/
  app/                 rotas (App Router): (public) (auth) (citizen)/cidadao (management)/gestao, api/, auth/confirm
  proxy.ts             Next 16 "proxy" (ex-middleware): CSP com nonce, renovação de sessão, barreira inicial
  components/          ui/ (botões, campos, tags, ícones) · feedback/ (estados) · data-display/ · layouts/
  features/            telas e formulários por domínio (auth, citizen, participation, education, staff, map)
  domain/              regras puras: permissões, ciclo de estados, rótulos (espelham o banco; testadas por paridade)
  server/
    auth/              getViewer (getClaims) e guards (requireCitizen / requireStaff)
    repositories/      consultas com o cliente do usuário → DataState (ok | empty | not_configured | unavailable | error)
    actions/           Server Actions validadas com zod (auth, citizen, staff)
  lib/                 env (zod), supabase (server/browser/admin/proxy), security (redirect, arquivos, rate limit), formatting
  styles/              tokens.css · base.css · components.css · layouts.css
supabase/migrations    7 migrations versionadas (schema, funções, RLS, storage, catálogo de papéis)
tests/                 unit · db (RLS em Postgres) · e2e (Playwright + axe)
```

## Princípios

- **Autorização em três camadas:** proxy (só redireciona visitante) → guard na página/ação → **RLS e funções `security definer` no banco** (decisão final, inclusive escopo por secretaria/escola).
- **Cliente privilegiado** (`lib/supabase/admin.ts`, chave secreta) é usado apenas em: convite de servidor, encerramento de sessões ao bloquear, registro de auditoria do convite. Sempre após checar permissão com o cliente do usuário.
- **Estados de dados explícitos** (`DataState`): nunca convertidos em números ou conteúdo de exemplo.
- **Um app, três experiências:** rotas e layouts separados; domínio, design system e infraestrutura compartilhados.

## Referências técnicas consultadas (2026-11-26)

A rede deste ambiente bloqueou nextjs.org, supabase.com e vercel.com. As APIs foram confirmadas pela documentação **embutida nos pacotes instalados**:
- `node_modules/next/dist/docs` (Next.js 16.4.6): `proxy.md` (middleware renomeado para proxy, runtime Node), `content-security-policy.md` (nonce via proxy), `preventing-flash-before-hydration.md` (script de tema).
- `@supabase/ssr` 0.12.7 (`README.md`, `docs/design.md`): somente `getAll`/`setAll`; `@supabase/auth-js` tipos: `getClaims()` para validar JWT no servidor.
Revalide contra a documentação online antes do deploy (nomes de chaves publicável/secreta e templates de e-mail).
