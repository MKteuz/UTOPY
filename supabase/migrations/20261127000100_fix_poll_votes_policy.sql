-- Utopy · 0009 · Corrige voto múltiplo em enquetes.
-- Na política original, "poll_id" sem qualificador dentro do subselect resolvia para
-- poll_options.poll_id, então o poll_id do voto nunca era comparado com a enquete da opção.
-- Um cidadão podia votar uma vez por enquete existente usando a mesma opção.
drop policy if exists poll_votes_insert on public.poll_votes;
create policy poll_votes_insert on public.poll_votes for insert to authenticated
  with check (citizen_id = auth.uid() and public.is_active_citizen() and exists (
    select 1 from public.polls p join public.poll_options o on o.poll_id = p.id
    where p.id = poll_votes.poll_id and o.id = poll_votes.option_id and p.status = 'published'
      and (p.opens_at is null or p.opens_at <= now()) and (p.closes_at is null or p.closes_at > now())));
