-- ═══════════════════════════════════════════════════════════════════════
-- Utopy (réplica São Lourenço da Serra) · Conteúdo inicial verificado
-- Verificação feita em 27/11/2026, lendo as fontes primárias abaixo:
--   • Câmara Municipal: Indicação nº 0190/2021 (PDF).
--   • Prefeitura (saolourencodaserra.sp.gov.br/novo): avisos de licitação, retificação,
--     republicação, Termo de Convênio 100351/2026 e projeto da Praça 10 de Agosto,
--     Chamada Pública nº 01/2026, Decreto 2.397/2025, página da Secretaria de Educação.
--   • VERBO ONLINE (imprensa regional), 02/02/2024.
--   • OpenStreetMap (Nominatim) para coordenadas — © colaboradores do OpenStreetMap, ODbL.
-- Nenhum participante, voto, comentário ou resultado é criado aqui.
-- Idempotente: pode ser reaplicado (usa slugs/chaves naturais).
-- ═══════════════════════════════════════════════════════════════════════

do $$
declare
  dep uuid;
  p1 uuid; p2 uuid; p3 uuid; p4 uuid;
  t uuid;
  w_praca uuid; w_maria uuid; w_deolindo uuid; w_rosas uuid;
  v_verified date := date '2026-11-27';
begin
  if exists (select 1 from public.local_topics where slug = 'reforma-praca-10-de-agosto') then
    raise notice 'conteúdo inicial já aplicado';
    return;
  end if;

  -- ── Equipe editorial (responsável pelo cadastro; não é órgão da Prefeitura) ──
  insert into public.departments (name, slug, kind, source_reference)
  values ('Equipe editorial do Utopy', 'utopy-editorial', 'unit', 'Cadastro interno do projeto Utopy, independente da Prefeitura')
  on conflict (slug) do nothing;
  select id into dep from public.departments where slug = 'utopy-editorial';

  -- ── Fontes de dados (consulta manual) ──
  insert into public.data_sources (name, institution, method, endpoint_reference, status, update_frequency, last_success_at) values
    ('Portal da Prefeitura de São Lourenço da Serra', 'Prefeitura Municipal de São Lourenço da Serra', 'manual', 'https://saolourencodaserra.sp.gov.br/novo/', 'active', 'Verificação manual pela equipe editorial', timestamptz '2026-11-27 12:00-03'),
    ('Câmara Municipal de São Lourenço da Serra', 'Câmara Municipal de São Lourenço da Serra', 'manual', 'https://cmsls.sp.gov.br/', 'active', 'Verificação manual pela equipe editorial', timestamptz '2026-11-27 12:00-03'),
    ('OpenStreetMap (coordenadas dos pontos do mapa)', 'Fundação OpenStreetMap — dados ODbL', 'manual', 'https://www.openstreetmap.org/', 'active', 'Consulta manual por ponto', timestamptz '2026-11-27 12:00-03'),
    ('Imprensa regional', 'Veículos de imprensa citados em cada assunto', 'manual', null, 'active', 'Somente como registro, nunca como dado oficial', timestamptz '2026-11-27 12:00-03')
  on conflict (name) do nothing;

  -- ═══ Enquetes (consultas comunitárias informais, sem votos) ═══
  insert into public.polls (title, description, context, category, status, opens_at, closes_at, results_public, is_featured)
  values ('Qual deveria ser a prioridade para reduzir os problemas de alagamento na região do Bairro dos Pratas?',
          'Enchentes nos Pratas',
          'Em 2021 vereadores pediram à Prefeitura estudos sobre enchentes constantes na Rua Aparício Prata Mendes (Indicação nº 0190/2021). Em janeiro de 2024, a imprensa regional registrou famílias atingidas no Bairro dos Pratas, Paiol do Meio e Centro. Veja as fontes em "O que está acontecendo em São Lourenço?".',
          'infraestrutura', 'published', timestamptz '2026-11-28 00:00-03', timestamptz '2027-02-28 23:59-03', true, true)
  returning id into p1;
  insert into public.poll_options (poll_id, label, position) values
    (p1, 'Melhorias no sistema de drenagem', 0),
    (p1, 'Limpeza e manutenção de galerias e bueiros', 1),
    (p1, 'Estudo técnico das áreas mais afetadas', 2),
    (p1, 'Melhorias no escoamento da água da chuva', 3),
    (p1, 'Monitoramento e alertas em períodos de chuva', 4);

  insert into public.polls (title, description, context, category, status, opens_at, closes_at, results_public, is_featured)
  values ('O que você considera mais importante na melhoria da Praça 10 de Agosto?',
          'Praça 10 de Agosto',
          'A Prefeitura publicou a Concorrência Eletrônica nº 02/2026 (Processo Administrativo nº 1531/2026) para a Reforma da Praça 10 de Agosto – Etapa 01, com valor referencial de R$ 592.807,46. Esta enquete não interfere no projeto licitado: é uma consulta informal sobre prioridades.',
          'lazer', 'published', timestamptz '2026-11-28 00:00-03', timestamptz '2027-02-28 23:59-03', true, true)
  returning id into p2;
  insert into public.poll_options (poll_id, label, position) values
    (p2, 'Mais iluminação e segurança', 0),
    (p2, 'Acessibilidade e calçadas adequadas', 1),
    (p2, 'Mais árvores e áreas de sombra', 2),
    (p2, 'Bancos e espaços de convivência', 3),
    (p2, 'Espaços para atividades culturais e esportivas', 4);

  insert into public.polls (title, description, context, category, status, opens_at, closes_at, results_public, is_featured)
  values ('O que você gostaria de ver mais valorizado nas refeições das escolas municipais?',
          'Alimentação escolar',
          'O cardápio escolar é definido por nutricionistas, de acordo com as necessidades de cada faixa etária. A Prefeitura publicou a Chamada Pública nº 01/2026 para comprar alimentos da agricultura familiar para o PNAE. As respostas são opinião da comunidade, não cardápio oficial.',
          'alimentacao_escolar', 'published', timestamptz '2026-11-28 00:00-03', timestamptz '2027-02-28 23:59-03', true, true)
  returning id into p3;
  insert into public.poll_options (poll_id, label, position) values
    (p3, 'Mais frutas da estação', 0),
    (p3, 'Maior variedade de legumes e verduras', 1),
    (p3, 'Alimentos provenientes da agricultura familiar', 2),
    (p3, 'Mais variedade de preparações', 3),
    (p3, 'Valorização de receitas e alimentos regionais', 4);

  insert into public.polls (title, description, context, category, status, opens_at, closes_at, results_public, is_featured)
  values ('Qual área merece receber mais atenção nos próximos projetos municipais?',
          'Prioridades da cidade',
          'Consulta comunitária informal, sem valor estatístico. Para participar de decisões oficiais sobre orçamento, acompanhe as audiências públicas divulgadas pela Prefeitura.',
          'geral', 'published', timestamptz '2026-11-28 00:00-03', timestamptz '2027-02-28 23:59-03', true, false)
  returning id into p4;
  insert into public.poll_options (poll_id, label, position) values
    (p4, 'Educação', 0), (p4, 'Infraestrutura', 1), (p4, 'Saúde', 2),
    (p4, 'Segurança', 3), (p4, 'Meio ambiente', 4), (p4, 'Mobilidade urbana', 5);

  -- ═══ Obras (situação administrativa conforme a última publicação localizada) ═══
  insert into public.works (title, description, department_id, status, category, location_text, latitude, longitude, location_precision,
                            reference_value, value_source, process_reference, info_date, status_note, publication_status, source_reference)
  values ('Reforma da Praça 10 de Agosto – Etapa 01',
          'Contratação de empresa de engenharia para a reforma da Praça 10 de Agosto, no Centro, incluindo materiais, mão de obra e equipamentos. O projeto publicado indica área de 2.025,00 m². O Termo de Convênio 100351/2026 com o Governo do Estado prevê R$ 500.000,00 do Estado e R$ 92.807,46 do Município. O prazo de execução informado na republicação é de 03 meses.',
          dep, 'bidding', 'lazer', 'Praça 10 de Agosto, Centro', -23.853590, -46.944062, 'approximate',
          592807.46, 'Valor referencial do edital da Concorrência Eletrônica nº 02/2026 (republicação de 16/04/2026) e Termo de Convênio 100351/2026. Não é valor contratado nem gasto.',
          'Concorrência Eletrônica nº 02/2026 · Processo Administrativo nº 1531/2026', date '2026-04-16',
          'Sessão pública prevista para 13/05/2026. O resultado da licitação não foi localizado nas publicações do portal da Prefeitura até 27/11/2026, e o PNCP não pôde ser consultado nesta verificação.',
          'published', 'Prefeitura Municipal de São Lourenço da Serra — republicação de 16/04/2026')
  returning id into w_praca;
  insert into public.work_links (work_id, title, url, kind, position) values
    (w_praca, 'Republicação da licitação (16/04/2026)', 'https://saolourencodaserra.sp.gov.br/novo/republicacao-da-licitacao-concorrencia-eletronica-no-02-2026-processo-administrativo-no-1531-2026/', 'official_source', 0),
    (w_praca, 'Edital retificado de 16/04/2026 (PDF)', 'https://saolourencodaserra.sp.gov.br/novo/wp-content/uploads/2026/04/RETIFICACAO-EDITAL-16.04.2026.pdf', 'document', 1),
    (w_praca, 'Termo de Convênio 100351/2026 (PDF)', 'https://saolourencodaserra.sp.gov.br/novo/wp-content/uploads/2026/04/Termo_de_convenio_assinado.pdf', 'document', 2),
    (w_praca, 'Projeto (PDF)', 'https://saolourencodaserra.sp.gov.br/novo/wp-content/uploads/2026/04/PROJETO-1.pdf', 'document', 3),
    (w_praca, 'Planilha orçamentária corrigida (PDF)', 'https://saolourencodaserra.sp.gov.br/novo/wp-content/uploads/2026/04/Planilha_orcamentaria_corrigida.pdf', 'document', 4);
  insert into public.work_updates (work_id, title, body, occurred_on, source_reference, publication_status) values
    (w_praca, 'Convênio com o Estado assinado', 'Termo de Convênio 100351/2026 com a Secretaria de Governo e Relações Institucionais: R$ 592.807,46 no total, sendo R$ 500.000,00 do Estado e R$ 92.807,46 do Município.', date '2026-02-02', 'Termo de Convênio 100351/2026 (PDF publicado pela Prefeitura)', 'published'),
    (w_praca, 'Aviso de licitação publicado', 'Concorrência Eletrônica nº 02/2026, com valor referencial de R$ 592.807,46, prazo de execução de 04 meses e sessão pública marcada para 30/03/2026.', date '2026-03-04', 'Aviso de licitação — portal da Prefeitura, 04/03/2026', 'published'),
    (w_praca, 'Edital retificado', 'A Prefeitura publicou a retificação do edital da Concorrência Eletrônica nº 02/2026.', date '2026-03-24', 'Retificação de edital — portal da Prefeitura, 24/03/2026', 'published'),
    (w_praca, 'Licitação republicada', 'Nova sessão pública marcada para 13/05/2026, às 08h30, com prazo de execução de 03 meses e vigência de 24 meses.', date '2026-04-16', 'Republicação — portal da Prefeitura, 16/04/2026', 'published');

  insert into public.works (title, description, department_id, status, category, location_text, latitude, longitude, location_precision,
                            reference_value, value_source, process_reference, info_date, status_note, publication_status, source_reference)
  values ('Pavimentação em trecho da Estrada Maria Soares Pereira (Itatuba)',
          'Contratação de empresa especializada para serviços de pavimentação em trecho da Estrada Maria Soares Pereira, no Bairro Itatuba. O trecho exato consta no projeto do edital.',
          dep, 'bidding', 'infraestrutura', 'Estrada Maria Soares Pereira, Bairro Itatuba (trecho não identificado no mapa)', -23.841428, -46.964293, 'approximate',
          415341.05, 'Valor estimado do aviso da Concorrência Eletrônica nº 05/2026 (03/06/2026). Não é valor contratado nem gasto.',
          'Concorrência Eletrônica nº 05/2026 · Processo Administrativo nº 3224/2026', date '2026-06-03',
          'Houve avisos anteriores para o mesmo objeto (Concorrências Eletrônicas nº 01/2026 e nº 03/2026). Sessão do último aviso prevista para 26/06/2026; resultado não localizado no portal da Prefeitura até 27/11/2026.',
          'published', 'Prefeitura Municipal de São Lourenço da Serra — aviso de 03/06/2026')
  returning id into w_maria;
  insert into public.work_links (work_id, title, url, kind, position) values
    (w_maria, 'Aviso da Concorrência Eletrônica nº 05/2026', 'https://saolourencodaserra.sp.gov.br/novo/aviso-de-licitacao-concorrencia-eletronica-no-05-2026-processo-administrativo-no-3224-2026/', 'official_source', 0),
    (w_maria, 'Aviso da Concorrência Eletrônica nº 03/2026', 'https://saolourencodaserra.sp.gov.br/novo/aviso-de-licitacao-concorrencia-eletronica-no-03-2026-processo-administrativo-no-3178-2026/', 'document', 1),
    (w_maria, 'Concorrência Eletrônica nº 01/2026', 'https://saolourencodaserra.sp.gov.br/novo/concorrencia-eletronica-no-01-2026-processo-administrativo-no-173-2026/', 'document', 2);
  insert into public.work_updates (work_id, title, body, occurred_on, source_reference, publication_status) values
    (w_maria, 'Concorrência Eletrônica nº 01/2026 publicada', 'Sessão pública marcada para 23/02/2026; prazo de execução de 05 meses.', date '2026-01-23', 'Portal da Prefeitura, 23/01/2026', 'published'),
    (w_maria, 'Concorrência Eletrônica nº 03/2026 publicada', 'Valor estimado de R$ 537.166,98, sessão em 12/05/2026 e prazo de execução de 06 meses.', date '2026-04-14', 'Portal da Prefeitura, 14/04/2026', 'published'),
    (w_maria, 'Concorrência Eletrônica nº 05/2026 publicada', 'Valor estimado de R$ 415.341,05, sessão em 26/06/2026 e prazo de execução de 04 meses.', date '2026-06-03', 'Portal da Prefeitura, 03/06/2026', 'published');

  insert into public.works (title, description, department_id, status, category, location_text, location_precision,
                            reference_value, value_source, process_reference, info_date, status_note, publication_status, source_reference)
  values ('Pavimentação em trecho da Rua Deolindo Despezio (Centro)',
          'Contratação de empresa especializada para serviços de pavimentação em trecho da Rua Deolindo Despezio, no Centro.',
          dep, 'bidding', 'infraestrutura', 'Rua Deolindo Despezio, Centro', 'none',
          341571.21, 'Valor estimado do aviso da Concorrência Eletrônica nº 06/2026 (11/06/2026). Não é valor contratado nem gasto.',
          'Concorrência Eletrônica nº 06/2026 · Processo Administrativo nº 4681/2026', date '2026-06-11',
          'Sessão pública prevista para 03/07/2026; resultado não localizado no portal da Prefeitura até 27/11/2026.',
          'published', 'Prefeitura Municipal de São Lourenço da Serra — aviso de 11/06/2026')
  returning id into w_deolindo;
  insert into public.work_links (work_id, title, url, kind) values
    (w_deolindo, 'Aviso da Concorrência Eletrônica nº 06/2026', 'https://saolourencodaserra.sp.gov.br/novo/aviso-de-licitacao-concorrencia-eletronica-no-06-2026-processo-administrativo-no-4681-2026/', 'official_source');

  insert into public.works (title, description, department_id, status, category, location_text, location_precision,
                            process_reference, info_date, status_note, publication_status, source_reference)
  values ('Pavimentação em trecho da Estrada das Rosas (Paiol do Meio)',
          'Contratação de empresa especializada em serviços de pavimentação em trecho da Estrada das Rosas, no Bairro Paiol do Meio.',
          dep, 'bidding', 'infraestrutura', 'Estrada das Rosas, Bairro Paiol do Meio', 'none',
          'Concorrência Eletrônica nº 07/2026 · Processo Administrativo nº 5461/2026', date '2026-06-15',
          'O aviso não informa o valor estimado no texto. Sessão pública prevista para 08/07/2026; resultado não localizado no portal da Prefeitura até 27/11/2026.',
          'published', 'Prefeitura Municipal de São Lourenço da Serra — aviso de 15/06/2026')
  returning id into w_rosas;
  insert into public.work_links (work_id, title, url, kind) values
    (w_rosas, 'Aviso da Concorrência Eletrônica nº 07/2026', 'https://saolourencodaserra.sp.gov.br/novo/aviso-de-licitacao-concorrencia-eletronica-no-07-2026-processo-administrativo-no-5461-2026/', 'official_source');

  -- ═══ O que está acontecendo em São Lourenço? ═══
  -- 1. Alagamentos na Rua Aparício Prata Mendes (documento oficial da Câmara)
  insert into public.local_topics (slug, title, summary, body, classification, category, location_text, published_on, verified_on, is_featured, related_poll_id)
  values ('alagamentos-rua-aparicio-prata-mendes',
          'Vereadores pediram estudo sobre enchentes na Rua Aparício Prata Mendes',
          'A Indicação nº 0190/2021 pede à Prefeitura um estudo sobre as enchentes constantes na Rua Aparício Prata Mendes, no Bairro dos Pratas.',
          E'Em 11 de agosto de 2021, os vereadores Ceará Pança, João Lobo, Polaco e Zelão apresentaram a Indicação nº 0190/2021, dirigida ao então Prefeito Municipal Interino, pedindo que fosse verificada a possibilidade de um estudo sobre as enchentes constantes na Rua Aparício Prata Mendes, no Bairro dos Pratas.\n\nSegundo a justificativa do documento, depois do asfaltamento da Estrada dos Pratas a rua ficou desnivelada, abaixo do nível do asfalto, e passou a alagar quando chove.\n\nUma indicação é uma sugestão do Legislativo ao Executivo; ela não obriga a execução de obra. O Utopy não localizou, até a data de verificação, publicação da Prefeitura sobre um estudo ou obra específica para essa rua.',
          'official', 'infraestrutura', 'Rua Aparício Prata Mendes, Bairro dos Pratas', date '2021-08-11', v_verified, true, p1)
  returning id into t;
  insert into public.local_topic_sources (topic_id, title, publisher, url, kind, published_on, accessed_on) values
    (t, 'Indicação nº 0190/2021 (PDF)', 'Câmara Municipal de São Lourenço da Serra', 'https://cmsls.sp.gov.br/processo-legislativo/arquivos/779499829a8f1f43f0c17c8267d0898e.pdf', 'primary', date '2021-08-11', v_verified);
  update public.local_topics set publication_status = 'published' where id = t;

  -- 2. Enchente de janeiro de 2024 (registro histórico)
  insert into public.local_topics (slug, title, summary, body, classification, category, location_text, published_on, verified_on, is_featured, related_poll_id)
  values ('enchente-janeiro-2024',
          'Registro histórico: enchente de janeiro de 2024 atingiu Pratas, Paiol do Meio e Centro',
          'Reportagem de 02/02/2024 relata famílias atingidas por enchente e deslizamentos e o repasse judicial de R$ 25 mil para auxiliá-las.',
          E'Segundo reportagem do VERBO ONLINE publicada em 2 de fevereiro de 2024, uma chuva forte atingiu a cidade e a região em janeiro de 2024, causando enchente e deslizamentos de terra. As localidades mais atingidas pelo acúmulo de água foram Paiol do Meio, Bairro dos Pratas e o Centro. A reportagem cita cerca de 40 famílias atingidas, entre 80 e 100 munícipes, número que ainda estava sendo levantado pela Prefeitura na época.\n\nO juiz da 4ª Vara de Itapecerica da Serra destinou R$ 25 mil, provenientes de prestações pecuniárias (penas alternativas), para o atendimento às famílias afetadas. Segundo a reportagem, o valor foi depositado na conta da Prefeitura.\n\nEste é um registro histórico. Ele não indica que exista uma emergência atual.',
          'historical', 'infraestrutura', 'Bairro dos Pratas, Paiol do Meio e Centro', date '2024-02-02', v_verified, true, p1)
  returning id into t;
  insert into public.local_topic_sources (topic_id, title, publisher, url, kind, published_on, accessed_on) values
    (t, 'Justiça repassa recurso de penas alternativas para atingidos da enchente em São Lourenço da Serra', 'VERBO ONLINE', 'https://verboonline.com.br/2024/02/02/justica-repassa-recurso-de-penas-alternativas-para-atingidos-da-enchente-em-sao-lourenco-da-serra/', 'press', date '2024-02-02', v_verified);
  update public.local_topics set publication_status = 'published' where id = t;

  -- 3. Decreto de situação de emergência por chuvas (2025)
  insert into public.local_topics (slug, title, summary, body, classification, category, published_on, verified_on)
  values ('decreto-emergencia-chuvas-2025',
          'Registro histórico: decreto de situação de emergência por chuvas em fevereiro de 2025',
          'O Decreto nº 2.397, de 03/02/2025, declarou situação de emergência em todo o município em decorrência das fortes chuvas.',
          E'O Decreto nº 2.397, de 3 de fevereiro de 2025, declarou situação de anormalidade em todo o território de São Lourenço da Serra em razão do elevado índice pluviométrico, caracterizando situação de emergência. O texto menciona inundações, alagamentos, deslizamentos de terra, aumento do volume de rios e córregos e danos em diversas localidades, e autoriza a mobilização dos órgãos municipais nas ações de resposta.\n\nEste é um registro histórico de um ato publicado em 2025. Para a situação atual, consulte a Defesa Civil e os canais oficiais da Prefeitura.',
          'historical', 'seguranca', date '2025-02-03', v_verified)
  returning id into t;
  insert into public.local_topic_sources (topic_id, title, publisher, url, kind, published_on, accessed_on) values
    (t, 'Decreto 2.397 de 03 de fevereiro de 2025', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/decreto-2-397-de-03-de-fevereiro-de-2025/', 'primary', date '2025-02-03', v_verified);
  update public.local_topics set publication_status = 'published' where id = t;

  -- 4. Reforma da Praça 10 de Agosto
  insert into public.local_topics (slug, title, summary, body, classification, category, location_text, published_on, verified_on, is_featured, related_poll_id, related_work_id)
  values ('reforma-praca-10-de-agosto',
          'Reforma da Praça 10 de Agosto está em licitação',
          'Concorrência Eletrônica nº 02/2026: valor referencial de R$ 592.807,46 para a Etapa 01, em área de 2.025 m². Valor de referência não é valor gasto.',
          E'A Prefeitura publicou a Concorrência Eletrônica nº 02/2026 (Processo Administrativo nº 1531/2026) para contratar empresa de engenharia para a Reforma da Praça 10 de Agosto – Etapa 01, no Centro. O valor referencial é de R$ 592.807,46 e o projeto publicado indica área de 2.025,00 m².\n\nO recurso vem do Termo de Convênio 100351/2026 com o Governo do Estado, assinado em 02/02/2026: R$ 500.000,00 do Estado e R$ 92.807,46 do Município.\n\nO aviso original é de 04/03/2026. O edital foi retificado em 24/03/2026, e a licitação foi republicada em 16/04/2026 com sessão pública em 13/05/2026. Até a data de verificação, o resultado não foi localizado no portal da Prefeitura. O valor referencial é uma estimativa do edital, não o valor contratado nem o valor gasto.',
          'official', 'lazer', 'Praça 10 de Agosto, Centro', date '2026-04-16', v_verified, true, p2, w_praca)
  returning id into t;
  insert into public.local_topic_sources (topic_id, title, publisher, url, kind, published_on, accessed_on, position) values
    (t, 'Republicação da licitação — Concorrência Eletrônica nº 02/2026', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/republicacao-da-licitacao-concorrencia-eletronica-no-02-2026-processo-administrativo-no-1531-2026/', 'primary', date '2026-04-16', v_verified, 0),
    (t, 'Aviso de licitação — Concorrência Eletrônica nº 02/2026', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/aviso-de-licitacao-concorrencia-eletronica-no-02-2026/', 'primary', date '2026-03-04', v_verified, 1),
    (t, 'Termo de Convênio 100351/2026 (PDF)', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/wp-content/uploads/2026/04/Termo_de_convenio_assinado.pdf', 'primary', date '2026-02-02', v_verified, 2),
    (t, 'Projeto da reforma (PDF)', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/wp-content/uploads/2026/04/PROJETO-1.pdf', 'primary', null, v_verified, 3);
  insert into public.local_topic_updates (topic_id, occurred_on, title, body, source_url) values
    (t, date '2026-03-24', 'Edital retificado', 'A Prefeitura publicou a retificação do edital da Concorrência Eletrônica nº 02/2026.', 'https://saolourencodaserra.sp.gov.br/novo/retificacao-de-edital-concorrencia-eletronica-no-02-2026-processo-administrativo-no-1531-2026/'),
    (t, date '2026-04-16', 'Licitação republicada', 'Nova sessão pública marcada para 13/05/2026.', 'https://saolourencodaserra.sp.gov.br/novo/republicacao-da-licitacao-concorrencia-eletronica-no-02-2026-processo-administrativo-no-1531-2026/');
  update public.local_topics set publication_status = 'published' where id = t;

  -- 5. Agricultura familiar na alimentação escolar
  insert into public.local_topics (slug, title, summary, body, classification, category, published_on, verified_on, is_featured, related_poll_id)
  values ('chamada-publica-agricultura-familiar-2026',
          'Chamada pública compra alimentos da agricultura familiar para as escolas',
          'A Chamada Pública nº 01/2026 (Processo Administrativo nº 228/2026) busca gêneros alimentícios da agricultura familiar para o Programa Nacional de Alimentação Escolar.',
          E'A Prefeitura tornou pública, em 22 de janeiro de 2026, a Chamada Pública nº 01/2026 (Processo Administrativo nº 228/2026), destinada à aquisição de gêneros alimentícios da Agricultura Familiar e do Empreendedor Familiar Rural para o Programa Nacional de Alimentação Escolar (PNAE).\n\nOs envelopes com documentação de habilitação e projeto de venda deveriam ser entregues até as 08h30 de 19/02/2026, no Protocolo Geral da Prefeitura (Praça 10 de Agosto, nº 305, Centro), com sessão pública às 09h00 do mesmo dia. A vigência prevista é de 12 meses.\n\nA chamada anterior, nº 02/2025, foi anulada em 18/12/2025, conforme publicação da Prefeitura.',
          'official', 'alimentacao_escolar', date '2026-01-22', v_verified, true, p3)
  returning id into t;
  insert into public.local_topic_sources (topic_id, title, publisher, url, kind, published_on, accessed_on, position) values
    (t, 'Chamada Pública nº 01/2026 — Processo Administrativo nº 228/2026', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/chamada-publica-no-01-2026-processo-administrativo-no-228-2026/', 'primary', date '2026-01-22', v_verified, 0),
    (t, 'Anulação da Chamada Pública 02/2025', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/anulacao-da-chamada-publica-02-2025/', 'primary', date '2025-12-18', v_verified, 1);
  update public.local_topics set publication_status = 'published' where id = t;

  -- 6. Pavimentações em licitação
  insert into public.local_topics (slug, title, summary, body, classification, category, published_on, verified_on, related_work_id)
  values ('pavimentacoes-em-licitacao-2026',
          'Pavimentação de vias: licitações publicadas em 2026',
          'Avisos para pavimentar trechos da Estrada Maria Soares Pereira (Itatuba), da Rua Deolindo Despezio (Centro) e da Estrada das Rosas (Paiol do Meio).',
          E'Em 2026 a Prefeitura publicou avisos de concorrência eletrônica para pavimentação de trechos de vias:\n\n• Estrada Maria Soares Pereira, Bairro Itatuba — Concorrências nº 01/2026 (23/01), nº 03/2026 (14/04, valor estimado de R$ 537.166,98) e nº 05/2026 (03/06, valor estimado de R$ 415.341,05).\n• Rua Deolindo Despezio, Centro — Concorrência nº 06/2026 (11/06), valor estimado de R$ 341.571,21.\n• Estrada das Rosas, Paiol do Meio — Concorrência nº 07/2026 (15/06); o aviso não informa o valor no texto.\n\nValores estimados não são valores contratados. Até a data de verificação, os resultados não foram localizados no portal da Prefeitura. Cada obra tem página própria em Obras.',
          'official', 'infraestrutura', date '2026-06-15', v_verified, w_maria)
  returning id into t;
  insert into public.local_topic_sources (topic_id, title, publisher, url, kind, published_on, accessed_on, position) values
    (t, 'Aviso — Concorrência Eletrônica nº 05/2026', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/aviso-de-licitacao-concorrencia-eletronica-no-05-2026-processo-administrativo-no-3224-2026/', 'primary', date '2026-06-03', v_verified, 0),
    (t, 'Aviso — Concorrência Eletrônica nº 06/2026', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/aviso-de-licitacao-concorrencia-eletronica-no-06-2026-processo-administrativo-no-4681-2026/', 'primary', date '2026-06-11', v_verified, 1),
    (t, 'Aviso — Concorrência Eletrônica nº 07/2026', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/aviso-de-licitacao-concorrencia-eletronica-no-07-2026-processo-administrativo-no-5461-2026/', 'primary', date '2026-06-15', v_verified, 2);
  update public.local_topics set publication_status = 'published' where id = t;

  -- 7. Manutenção na Escola Municipal dos Pereiras
  insert into public.local_topics (slug, title, summary, body, classification, category, published_on, verified_on)
  values ('manutencao-escola-municipal-dos-pereiras',
          'Manutenção da área externa da Escola Municipal dos Pereiras',
          'Pedido de propostas, por dispensa de licitação, para executar piso em concreto armado na área externa da escola.',
          E'Em 28 de agosto de 2026, a Prefeitura publicou dispensa para contratar empresa de obras para a manutenção da área externa da Escola Municipal dos Pereiras, com execução de piso em concreto armado moldado no local, conforme termo de referência. As propostas deveriam ser enviadas até 02 de setembro.\n\nAté a data de verificação, o Utopy não localizou publicação sobre a contratação ou a execução.',
          'official', 'educacao', date '2026-08-28', v_verified)
  returning id into t;
  insert into public.local_topic_sources (topic_id, title, publisher, url, kind, published_on, accessed_on) values
    (t, 'Dispensa — manutenção da área externa da Escola Municipal dos Pereiras', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/dispensa-na-contratacao-de-empresa-prestadora-de-servicos-de-obras-para-manutencao-da-area-externa-da-escola-municipal-dos-pereiras/', 'primary', date '2026-08-28', v_verified);
  update public.local_topics set publication_status = 'published' where id = t;

  -- 8. Rede municipal de ensino
  insert into public.local_topics (slug, title, summary, body, classification, category, published_on, verified_on)
  values ('rede-municipal-de-ensino',
          'Rede municipal de ensino: 14 unidades escolares, segundo a Secretaria',
          'A página da Secretaria de Educação informa 14 unidades escolares e 1.639 alunos. É uma informação publicada em 2024 e pode estar desatualizada.',
          E'Segundo a página da Secretaria de Educação no portal da Prefeitura (última atualização registrada em 21/11/2024), a rede municipal tem 14 unidades escolares, que atendem a Educação Infantil (creche, de 0 a 3 anos, e pré-escola, de 4 e 5 anos), as séries iniciais do Ensino Fundamental e a EJA, com 1.639 alunos.\n\nA página também cita, como desafio, o déficit de vagas em creche. Contato da Secretaria: Rua Ivone Pires Gonçalves Guimarães, 300, Centro, telefone (11) 4687-2700, das 8h às 17h.\n\nComo o número é de 2024, confirme com a Secretaria antes de usá-lo.',
          'official', 'educacao', date '2024-11-21', v_verified)
  returning id into t;
  insert into public.local_topic_sources (topic_id, title, publisher, url, kind, published_on, accessed_on) values
    (t, 'Secretaria de Educação', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/diretorias/educacao-e-cultura/', 'primary', date '2024-11-21', v_verified);
  update public.local_topics set publication_status = 'published' where id = t;

  -- 9. Audiências públicas de orçamento
  insert into public.local_topics (slug, title, summary, body, classification, category, published_on, verified_on)
  values ('audiencias-publicas-orcamento-2026',
          'Audiências públicas sobre o orçamento municipal',
          'A Prefeitura divulgou a audiência pública da LDO 2027 e a do 2º quadrimestre de 2026, espaços oficiais para acompanhar as contas e prioridades.',
          E'A Prefeitura publicou chamadas para a Audiência Pública da LDO (Lei de Diretrizes Orçamentárias) para 2027, em 29/07/2026, e para a Audiência Pública do 2º quadrimestre de 2026, em 07/10/2026.\n\nAudiências públicas são canais oficiais de participação. As enquetes do Utopy são consultas informais e não substituem esses espaços. Consulte a publicação original para data, horário e local de cada audiência.',
          'official', 'geral', date '2026-10-07', v_verified)
  returning id into t;
  insert into public.local_topic_sources (topic_id, title, publisher, url, kind, published_on, accessed_on, position) values
    (t, 'Audiência Pública – 2º Quadrimestre de 2026', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/audiencia-publica-2o-quadrimestre-de-2026/', 'primary', date '2026-10-07', v_verified, 0),
    (t, 'Audiência Pública da LDO para 2027', 'Prefeitura Municipal de São Lourenço da Serra', 'https://saolourencodaserra.sp.gov.br/novo/audiencia-publica-da-ldo-lei-de-diretrizes-orcamentarias-para-2027/', 'primary', date '2026-07-29', v_verified, 1);
  update public.local_topics set publication_status = 'published' where id = t;

  -- ═══ Pontos do mapa (coordenadas do OpenStreetMap; nenhuma localização de cidadão) ═══
  insert into public.map_places (name, kind, description, latitude, longitude, location_precision, coordinates_source, source_url, work_id, local_topic_id, verified_on, publication_status) values
    ('Praça 10 de Agosto', 'public_space', 'Praça central. A reforma da Etapa 01 está em licitação.', -23.853590, -46.944062, 'exact', 'OpenStreetMap way/178639399 (leisure=park)', 'https://www.openstreetmap.org/way/178639399', w_praca, (select id from public.local_topics where slug = 'reforma-praca-10-de-agosto'), v_verified, 'published'),
    ('Prefeitura Municipal de São Lourenço da Serra', 'public_service', 'Sede da Prefeitura, na Praça 10 de Agosto (Protocolo Geral no nº 305).', -23.852928, -46.943507, 'exact', 'OpenStreetMap node/9146943791 (amenity=townhall)', 'https://www.openstreetmap.org/node/9146943791', null, null, v_verified, 'published'),
    ('E.E. Professora Marianinha Queiroz', 'school', 'Escola estadual na Praça 10 de Agosto, 35, Centro (dados do OpenStreetMap).', -23.852731, -46.943859, 'exact', 'OpenStreetMap way/490969827 (amenity=school)', 'https://www.openstreetmap.org/way/490969827', null, null, v_verified, 'published'),
    ('Escola Municipal de Ensino Fundamental Bairro da Barrinha', 'school', 'Estrada da Barrinha, Barrinha (dados do OpenStreetMap).', -23.868001, -46.929127, 'exact', 'OpenStreetMap way/970501198 (amenity=school)', 'https://www.openstreetmap.org/way/970501198', null, null, v_verified, 'published'),
    ('Escola Municipal de Educação Infantil — Paiol do Meio', 'school', 'Rua Santa Cruz, 195, Paiol do Meio (dados do OpenStreetMap).', -23.884541, -46.976744, 'exact', 'OpenStreetMap way/964810168 (amenity=kindergarten)', 'https://www.openstreetmap.org/way/964810168', null, null, v_verified, 'published'),
    ('Creche Municipal Despézio', 'school', 'Rua da Comunidade, Despézio (dados do OpenStreetMap).', -23.817351, -46.929797, 'exact', 'OpenStreetMap way/969252066 (amenity=childcare)', 'https://www.openstreetmap.org/way/969252066', null, null, v_verified, 'published'),
    ('Estrada das Pratas — região com alagamentos documentados', 'issue', 'A Rua Aparício Prata Mendes, citada na Indicação nº 0190/2021, não consta no OpenStreetMap. O ponto marca a Estrada das Pratas, citada no mesmo documento.', -23.872628, -46.944326, 'approximate', 'OpenStreetMap way/178639351 (Estrada das Pratas)', 'https://www.openstreetmap.org/way/178639351', null, (select id from public.local_topics where slug = 'alagamentos-rua-aparicio-prata-mendes'), v_verified, 'published'),
    ('Paiol do Meio — área atingida na enchente de janeiro de 2024', 'issue', 'Registro histórico (reportagem de 02/02/2024). O ponto marca o bairro, não um endereço.', -23.883995, -46.976668, 'approximate', 'OpenStreetMap node/8925217799 (place=village)', 'https://www.openstreetmap.org/node/8925217799', null, (select id from public.local_topics where slug = 'enchente-janeiro-2024'), v_verified, 'published'),
    ('Estrada Maria Soares Pereira — pavimentação em licitação', 'work', 'O ponto marca a estrada; o trecho exato da obra consta no projeto do edital.', -23.841428, -46.964293, 'approximate', 'OpenStreetMap way/590544049 (Estrada Maria Soares Pereira)', 'https://www.openstreetmap.org/way/590544049', w_maria, null, v_verified, 'published');

  -- ═══ Alimentação escolar: pontos de partida para a comunidade apoiar ═══
  -- origem 'platform': sugestões iniciais da equipe do Utopy, sem autor cidadão e sem apoios.
  insert into public.meal_ideas (title, description, origin, status) values
    ('Arroz, feijão, frango desfiado e legumes', 'Combinação tradicional e completa, com legumes variados ao longo da semana. Sujeita à avaliação das nutricionistas para cada faixa etária.', 'platform', 'published'),
    ('Preparações com abóbora, mandioca e outros alimentos regionais', 'Usar alimentos comuns na região em preparações variadas, como purês, assados e cozidos. Sujeita à avaliação nutricional.', 'platform', 'published'),
    ('Frutas da estação', 'Oferecer frutas da época, que costumam ser mais frescas e acessíveis, em diferentes momentos da rotina escolar.', 'platform', 'published'),
    ('Alimentos da agricultura familiar', 'Ampliar o uso de alimentos comprados de agricultores familiares, como prevê o PNAE, valorizando produtores locais.', 'platform', 'published'),
    ('Mais variedade de verduras e legumes', 'Alternar verduras e legumes ao longo do mês para ampliar a variedade de cores, sabores e nutrientes.', 'platform', 'published'),
    ('Receitas regionais equilibradas', 'Incluir receitas típicas da região adaptadas às recomendações nutricionais, com participação das cozinheiras e nutricionistas.', 'platform', 'published');
end $$;
