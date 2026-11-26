# Publicar na Vercel

Não houve deploy neste trabalho (sem conta/credenciais).

1. Suba o repositório para o GitHub e importe em vercel.com → *Add New Project* (framework detectado: Next.js; build `next build`; Node ≥ 20.9).
2. **Environment Variables** (Production e Preview, antes do primeiro build — variáveis `NEXT_PUBLIC_*` são embutidas no build):
   | Nome | Valor | Exposição |
   |---|---|---|
   | `NEXT_PUBLIC_APP_URL` | `https://<dominio>` | pública |
   | `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto | pública |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | chave publicável | pública (limitada por RLS) |
   | `SUPABASE_SECRET_KEY` | chave secreta | **somente servidor; marque como Sensitive** |
   | `UTOPY_INSTITUTIONAL_MODE` | `preparation` | servidor |
   | `NEXT_PUBLIC_ENABLE_DESIGN_SYSTEM` | `false` | pública |
3. Use um projeto Supabase **separado** para Preview, ou não defina as variáveis em Preview (o app roda em modo configuração pendente).
4. Após o deploy, atualize no Supabase a *Site URL* e as *Redirect URLs* com o domínio final.
5. Domínio: não use domínio ou subdomínio da prefeitura sem autorização formal.
6. Verificação pós-deploy: `/` abre; `/entrar` sem alerta de configuração; cadastro recebe e-mail; `/gestao` redireciona visitante para `/entrar`; cabeçalho `content-security-policy` presente.
7. `robots` está como `noindex` em `src/app/layout.tsx` até a autorização institucional.
