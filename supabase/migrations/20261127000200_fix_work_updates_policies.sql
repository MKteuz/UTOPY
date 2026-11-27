-- Utopy · 0010 · Corrige as políticas de atualizações de obra.
-- "publication_status" sem qualificador dentro do subselect resolvia para works.publication_status.
-- Efeitos: rascunhos de atualização de obras publicadas ficavam legíveis pela API pública, e a
-- exigência de works.publish era testada contra a obra, não contra a atualização.
drop policy if exists work_updates_read on public.work_updates;
drop policy if exists work_updates_write on public.work_updates;

create policy work_updates_read on public.work_updates for select to anon, authenticated
  using (exists (select 1 from public.works w where w.id = work_updates.work_id and (
    (work_updates.publication_status = 'published' and w.publication_status = 'published')
    or public.has_permission('works.manage', w.department_id))));

create policy work_updates_write on public.work_updates for all to authenticated
  using (exists (select 1 from public.works w where w.id = work_updates.work_id and public.has_permission('works.manage', w.department_id)))
  with check (work_updates.author_id = auth.uid() and exists (
    select 1 from public.works w where w.id = work_updates.work_id and public.has_permission('works.manage', w.department_id)
      and (work_updates.publication_status <> 'published' or public.has_permission('works.publish', w.department_id))));
