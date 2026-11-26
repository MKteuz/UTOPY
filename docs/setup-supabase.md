# Configurar o Supabase

Nada abaixo foi executado contra um projeto real neste trabalho: não havia credenciais. As migrations foram validadas em Postgres 16 local com shim (ver database.md).

1. **Criar o projeto** em supabase.com (região sugerida: São Paulo, `sa-east-1`). Anote a URL do projeto.
2. **Chaves** (Project Settings → API Keys): copie a **publicável** (`sb_publishable_…`) e a **secreta** (`sb_secret_…`). Projetos antigos podem usar `anon`/`service_role` nos mesmos lugares.
3. **Aplicar migrations** — com a CLI:
   ```bash
   npx supabase login
   npx supabase link --project-ref <referencia-do-projeto>
   npx supabase db push
   psql "<connection string>" -f supabase/seed.sql
   ```
   ou cole cada arquivo de `supabase/migrations` em ordem no SQL Editor.
4. **Auth** (Authentication → Providers/Settings):
   - Email: habilitar, **Confirm email = on**, senha mínima 10.
   - Site URL: `https://<seu-dominio>`; Redirect URLs: `https://<seu-dominio>/auth/confirm`, `http://localhost:3000/auth/confirm`.
   - Templates de e-mail (Confirm signup, Invite, Reset password): link
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup` (troque `type` por `invite` e `recovery` nos respectivos templates).
   - SMTP próprio (Settings → SMTP) antes de produção — o SMTP padrão tem limite baixo.
   - MFA (TOTP) habilitado para uso pelos administradores.
5. **Storage**: os buckets são criados pela migration 0007. Confira em Storage que `request-attachments` e `internal-documents` estão **privados**.
6. **Primeiro administrador** (único passo manual com privilégio total, faça pelo SQL Editor e registre em ata):
   ```sql
   -- após o servidor criar a conta e confirmar o e-mail:
   insert into public.staff_members (user_id, status, activated_at) values ('<uuid do usuário>', 'active', now());
   insert into public.staff_role_assignments (user_id, role_key) values ('<uuid do usuário>', 'admin');
   insert into public.audit_log (action, resource_type, resource_id, context)
     values ('staff.bootstrap_admin', 'staff_member', '<uuid do usuário>', '{"via":"sql_editor"}');
   ```
   Os demais servidores são convidados pela tela **Gestão → Equipes**.
7. **Variáveis** no `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_APP_URL`.
8. **Configuração inicial no app** (Gestão → Configurações): departamentos com fonte, categorias (nascem inativas), fontes de dados.
9. **Tipos do banco** (opcional, recomendado): `npx supabase gen types typescript --linked > src/types/database.ts`.
