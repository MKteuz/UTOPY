-- Utopy · 0011 · Arquivos do bucket internal-documents seguem a visibilidade do documento.
-- A política original liberava qualquer arquivo do bucket para qualquer servidor ativo,
-- inclusive os de documentos "restricted" (que a tabela documents limita a quem gere documentos).
-- Agora o arquivo só é legível se o usuário puder ler o registro correspondente em documents
-- (o subselect roda com a RLS de documents do próprio usuário).
drop policy if exists "internos: leitura" on storage.objects;
create policy "internos: leitura" on storage.objects for select to authenticated
  using (bucket_id = 'internal-documents' and public.is_active_staff() and exists (
    select 1 from public.documents d
    where d.storage_bucket = 'internal-documents' and d.storage_path = objects.name));
