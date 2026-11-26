# Utopy

**Sua cidade. Sua voz. Seu futuro.** Plataforma cívica de participação, serviços, informação pública e gestão, pensada para São Lourenço da Serra (SP).

> **Situação:** projeto em preparação. **Não é canal oficial da prefeitura.** Nenhum dado fictício é exibido; sem fonte verificada, os módulos aparecem como “não integrado”.

## O que existe

| Portal | Rotas | Para quem |
|---|---|---|
| Público | `/`, `/servicos`, `/avisos`, `/obras`, `/educacao`, `/saude`, `/transporte`, `/transparencia`, `/mapa`, `/participacao`, `/como-funciona`, páginas institucionais | Qualquer pessoa, sem conta |
| Cidadão | `/cidadao/*` — protocolos, problemas urbanos, agendamentos, LAI/e-SIC, ouvidoria, participação, enquetes, avisos, perfil | Cidadão com conta ativa |
| Gestão | `/gestao/*` — fila, protocolos, ouvidoria, LAI, agendamentos, obras, comunicação, educação, documentos, moderação, equipes, permissões, auditoria, relatórios, configurações | Servidores convidados, por papel e escopo |
| Acesso | `/entrar`, `/cadastro`, `/recuperar-senha`, `/redefinir-senha`, `/verificar-email`, `/convite`, `/auth/confirm` | — |

Stack: **Next.js 16.4 (App Router) · React 19 · TypeScript estrito · Supabase (Postgres, Auth, Storage, RLS) · Vercel**. CSS próprio com tokens (sem framework), fontes self-hosted (`@fontsource`).

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # deixe vazio para o modo "configuração pendente"
npm run dev
```

Sem variáveis do Supabase o app funciona em **modo configuração pendente**: o portal público abre normalmente; login, cadastro e portais mostram que a autenticação não está conectada — nada é simulado.

Para conectar o banco: [docs/setup-supabase.md](docs/setup-supabase.md). Para publicar: [docs/deploy-vercel.md](docs/deploy-vercel.md).

## Qualidade

```bash
npm run typecheck      # tsc --noEmit
npm run lint           # eslint (next core-web-vitals + typescript)
npm test               # unitários (vitest)
npm run test:db        # migrations + RLS em Postgres real (TEST_DATABASE_URL)
npm run test:e2e       # Playwright + axe (desktop e mobile, claro e escuro)
npm run build
```

Detalhes em [docs/testing.md](docs/testing.md).

## Documentação

- [Arquitetura](docs/architecture.md) · [Banco de dados](docs/database.md) · [Segurança e LGPD](docs/security.md)
- [Matriz de permissões](docs/permissions-matrix.md) · [Sistema de design](docs/design-system.md)
- [Setup Supabase](docs/setup-supabase.md) · [Deploy Vercel](docs/deploy-vercel.md)
- [Decisões pendentes](docs/pending-decisions.md) · [Testes](docs/testing.md)
