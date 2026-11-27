-- Utopy · 0012 · Categoria e escola do rascunho deixam de ser alteráveis pelo cidadão.
-- Elas só eram validadas (categoria ativa, do mesmo tipo; departamento derivado) na criação.
-- Por UPDATE direto o cidadão podia trocar para uma categoria inativa, de outro tipo ou outra
-- escola, deixando o protocolo com departamento incoerente. O portal não edita esses campos.
create or replace function public.guard_service_request_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if old.status <> 'draft' or old.citizen_id <> auth.uid() then
    raise exception 'alteração permitida apenas pelas operações de atendimento' using errcode = '42501';
  end if;
  if (new.status, new.protocol_number, new.assigned_to, new.priority, new.department_id, new.citizen_id, new.kind, new.category_id, new.school_id)
     is distinct from (old.status, old.protocol_number, old.assigned_to, old.priority, old.department_id, old.citizen_id, old.kind, old.category_id, old.school_id) then
    raise exception 'campos controlados pelo sistema não podem ser alterados' using errcode = '42501';
  end if;
  return new;
end; $$;
