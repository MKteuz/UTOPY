-- Seed de DESENVOLVIMENTO/PRODUÇÃO: somente catálogos de referência.
-- Não cria pessoas, escolas, obras, protocolos, serviços ou horários.
-- Papéis e permissões já são inseridos pela migration 0007.

-- Temas da participação cidadã (mesmas categorias temáticas do protótipo original).
insert into public.proposal_topics (name) values
  ('Infraestrutura'), ('Educação'), ('Saúde'), ('Meio ambiente'), ('Segurança'), ('Cultura'), ('Mobilidade'), ('Lazer')
on conflict (name) do nothing;
