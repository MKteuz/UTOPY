import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, asCommit, createUser, setupDatabase, type Db } from "./harness";

/**
 * Regras da réplica (migration 20261128000100): enquetes, informação local com fonte,
 * obras com valores documentados, mapa, alimentação escolar e limites anti-spam.
 * Fixtures existem apenas neste banco descartável.
 */
let db: Db;
const ids: Record<string, string> = {};
const denied = (p: Promise<unknown>) => expect(p).rejects.toThrow();

beforeAll(async () => {
  db = await setupDatabase();
  for (const n of ["Ana", "Bruno", "Carla", "Admin", "Comunicador"]) ids[n] = await createUser(db, n);
  const q = (sql: string, p: unknown[] = []) => db.query(sql, p);
  for (const [u, r] of [[ids.Admin, "admin"], [ids.Comunicador, "communication"]] as const) {
    await q("insert into public.staff_members (user_id, status) values ($1, 'active')", [u]);
    await q("insert into public.staff_role_assignments (user_id, role_key) values ($1, $2)", [u, r]);
  }
  ids.dep = (await q("insert into public.departments (name, slug) values ('Equipe editorial (teste)', 'editorial') returning id")).rows[0].id;
  ids.poll = (await q("insert into public.polls (title, status, results_public, category) values ('Enquete de teste aberta', 'published', true, 'infraestrutura') returning id")).rows[0].id;
  ids.optA = (await q("insert into public.poll_options (poll_id, label, position) values ($1, 'Alternativa A', 0) returning id", [ids.poll])).rows[0].id;
  ids.optB = (await q("insert into public.poll_options (poll_id, label, position) values ($1, 'Alternativa B', 1) returning id", [ids.poll])).rows[0].id;
  ids.closed = (await q("insert into public.polls (title, status, results_public, opens_at, closes_at) values ('Enquete encerrada', 'published', true, now() - interval '10 days', now() - interval '1 day') returning id")).rows[0].id;
  ids.closedOpt = (await q("insert into public.poll_options (poll_id, label) values ($1, 'X') returning id", [ids.closed])).rows[0].id;
  ids.privatePoll = (await q("insert into public.polls (title, status, results_public) values ('Resultado reservado', 'published', false) returning id")).rows[0].id;
  await q("insert into public.poll_options (poll_id, label) values ($1, 'Y')", [ids.privatePoll]);
});

afterAll(async () => { await db?.end(); });

describe("enquetes", () => {
  it("registra o voto e bloqueia o segundo voto da mesma conta", async () => {
    await asCommit(db, ids.Ana!, (q) => q("insert into public.poll_votes (poll_id, option_id, citizen_id) values ($1,$2,$3)", [ids.poll, ids.optA, ids.Ana]));
    await denied(as(db, ids.Ana!, (q) => q("insert into public.poll_votes (poll_id, option_id, citizen_id) values ($1,$2,$3)", [ids.poll, ids.optB, ids.Ana])));
  });

  it("não permite votar em nome de outra pessoa, nem em enquete encerrada", async () => {
    await denied(as(db, ids.Bruno!, (q) => q("insert into public.poll_votes (poll_id, option_id, citizen_id) values ($1,$2,$3)", [ids.poll, ids.optA, ids.Ana])));
    await denied(as(db, ids.Bruno!, (q) => q("insert into public.poll_votes (poll_id, option_id, citizen_id) values ($1,$2,$3)", [ids.closed, ids.closedOpt, ids.Bruno])));
  });

  it("voto não pode ser trocado nem apagado pelo cidadão", async () => {
    const upd = await as(db, ids.Ana!, (q) => q("update public.poll_votes set option_id = $1 where citizen_id = $2 returning 1", [ids.optB, ids.Ana]));
    expect(upd.rowCount).toBe(0);
    const del = await as(db, ids.Ana!, (q) => q("delete from public.poll_votes where citizen_id = $1 returning 1", [ids.Ana]));
    expect(del.rowCount).toBe(0);
  });

  it("resultado agregado reflete os votos reais e respeita 'resultado público'", async () => {
    const rows = (await as(db, "anon", (q) => q("select poll_id, option_id, votes::int from public.poll_results_overview()"))).rows;
    expect(rows.find((r) => r.option_id === ids.optA)?.votes).toBe(1);
    expect(rows.find((r) => r.option_id === ids.optB)?.votes).toBe(0);
    expect(rows.some((r) => r.poll_id === ids.privatePoll)).toBe(false);
  });

  it("depois do primeiro voto, as alternativas ficam travadas (inclusive para a gestão)", async () => {
    await denied(as(db, ids.Comunicador!, (q) => q("update public.poll_options set label = 'Outro texto' where id = $1", [ids.optA])));
    await denied(as(db, ids.Comunicador!, (q) => q("insert into public.poll_options (poll_id, label) values ($1, 'Nova')", [ids.poll])));
    await denied(as(db, ids.Comunicador!, (q) => q("delete from public.poll_options where id = $1", [ids.optB])));
  });

  it("gestão encerra a enquete; cidadão não edita enquete", async () => {
    await as(db, ids.Comunicador!, async (q) => {
      const r = await q("update public.polls set closes_at = now() where id = $1 returning id", [ids.poll]);
      expect(r.rowCount).toBe(1);
    });
    const r = await as(db, ids.Bruno!, (q) => q("update public.polls set title = 'Invadido' where id = $1 returning 1", [ids.poll]));
    expect(r.rowCount).toBe(0);
  });

  it("votos por dia só para quem gerencia enquetes", async () => {
    const staff = await as(db, ids.Comunicador!, (q) => q("select * from public.poll_votes_by_day($1)", [ids.poll]));
    expect(staff.rowCount).toBe(1);
    const citizen = await as(db, ids.Bruno!, (q) => q("select * from public.poll_votes_by_day($1)", [ids.poll]));
    expect(citizen.rowCount).toBe(0);
  });
});

describe("informação local com fonte", () => {
  it("assunto não é publicado sem fonte e anônimo só vê publicados", async () => {
    const topic = await asCommit(db, ids.Comunicador!, async (q) => {
      const t = await q(`insert into public.local_topics (slug, title, summary, body, classification, published_on, verified_on)
        values ('assunto-teste', 'Assunto de teste', 'Resumo do assunto de teste com tamanho suficiente.', 'Corpo do assunto de teste.', 'official', current_date, current_date) returning id`);
      return t.rows[0].id as string;
    });
    await denied(as(db, ids.Comunicador!, (q) => q("update public.local_topics set publication_status = 'published' where id = $1", [topic])));
    expect((await as(db, "anon", (q) => q("select 1 from public.local_topics where id = $1", [topic]))).rowCount).toBe(0);

    await asCommit(db, ids.Comunicador!, async (q) => {
      await q("insert into public.local_topic_sources (topic_id, title, publisher, url, accessed_on) values ($1, 'Fonte', 'Prefeitura', 'https://example.org/a', current_date)", [topic]);
      await q("update public.local_topics set publication_status = 'published' where id = $1", [topic]);
    });
    expect((await as(db, "anon", (q) => q("select 1 from public.local_topic_sources s join public.local_topics t on t.id = s.topic_id where t.id = $1", [topic]))).rowCount).toBe(1);
  });

  it("fonte exige link https e cidadão não cadastra assunto", async () => {
    await denied(db.query("insert into public.local_topic_sources (topic_id, title, publisher, url, accessed_on) select id, 'x fonte', 'y', 'http://inseguro', current_date from public.local_topics limit 1"));
    await denied(as(db, ids.Bruno!, (q) => q(`insert into public.local_topics (slug, title, summary, body, classification, published_on, verified_on)
      values ('invasao', 'Assunto invasor', 'Resumo invasor com tamanho suficiente aqui.', 'Corpo invasor.', 'news', current_date, current_date)`)));
  });
});

describe("obras e mapa", () => {
  it("valor sem fonte é recusado; status 'contratada' existe", async () => {
    await denied(db.query("insert into public.works (title, description, department_id, source_reference, reference_value) values ('Obra teste', 'desc', $1, 'fonte', 1000)", [ids.dep]));
    const ok = await db.query("insert into public.works (title, description, department_id, source_reference, reference_value, value_source, status) values ('Obra teste', 'desc', $1, 'fonte', 1000, 'Edital nº 1', 'contracted') returning id", [ids.dep]);
    expect(ok.rowCount).toBe(1);
  });

  it("ponto do mapa exige origem da coordenada", async () => {
    await denied(db.query("insert into public.map_places (name, kind, latitude, longitude, coordinates_source, verified_on) values ('Ponto', 'interest', -23.8, -46.9, '', current_date)"));
  });
});

describe("alimentação escolar", () => {
  it("ideia da comunidade entra pendente; autor não se autopublica; moderação publica", async () => {
    const idea = await asCommit(db, ids.Ana!, async (q) => (await q(
      "insert into public.meal_ideas (title, description, origin, author_id) values ('Mais frutas', 'Frutas da estação em todas as refeições da semana.', 'community', $1) returning id", [ids.Ana])).rows[0].id as string);
    await denied(as(db, ids.Ana!, (q) => q("insert into public.meal_ideas (title, description, origin, author_id, status) values ('Ideia direta', 'Tentando publicar sem moderação nenhuma.', 'community', $1, 'published')", [ids.Ana])));
    const self = await as(db, ids.Ana!, (q) => q("update public.meal_ideas set status = 'published' where id = $1 returning 1", [idea]));
    expect(self.rowCount).toBe(0); // RLS: a linha nem é alcançável para atualização pelo autor
    expect((await as(db, "anon", (q) => q("select 1 from public.public_meal_ideas where id = $1", [idea]))).rowCount).toBe(0);

    await asCommit(db, ids.Comunicador!, (q) => q("update public.meal_ideas set status = 'published' where id = $1", [idea]));
    const pub = (await as(db, "anon", (q) => q("select author_name from public.public_meal_ideas where id = $1", [idea]))).rows[0];
    expect(pub.author_name).toBe("Ana");
    ids.idea = idea;
  });

  it("um apoio por conta; autor não apoia a própria ideia; contador acompanha", async () => {
    await asCommit(db, ids.Bruno!, (q) => q("insert into public.meal_idea_supports (idea_id, citizen_id) values ($1, $2)", [ids.idea, ids.Bruno]));
    await denied(as(db, ids.Bruno!, (q) => q("insert into public.meal_idea_supports (idea_id, citizen_id) values ($1, $2)", [ids.idea, ids.Bruno])));
    await denied(as(db, ids.Ana!, (q) => q("insert into public.meal_idea_supports (idea_id, citizen_id) values ($1, $2)", [ids.idea, ids.Ana])));
    expect((await db.query("select support_count from public.meal_ideas where id = $1", [ids.idea])).rows[0].support_count).toBe(1);
  });
});

describe("anti-spam e indicadores", () => {
  it("bloqueia rajada de comentários (6º em 5 minutos)", async () => {
    const topic = (await db.query("select id from public.proposal_topics limit 1")).rows[0].id;
    const prop = await asCommit(db, ids.Carla!, async (q) => (await q(
      "insert into public.proposals (author_id, topic_id, title, problem, proposal) values ($1, $2, 'Proposta de teste para comentários', $3, $3) returning id",
      [ids.Carla, topic, "Texto com tamanho suficiente para passar na validação do banco."])).rows[0].id as string);
    await as(db, ids.Bruno!, async (q) => {
      for (let i = 0; i < 5; i++) await q("insert into public.proposal_comments (proposal_id, author_id, body) values ($1, $2, $3)", [prop, ids.Bruno, `Comentário ${i}`]);
      await expect(q("insert into public.proposal_comments (proposal_id, author_id, body) values ($1, $2, 'sexto')", [prop, ids.Bruno])).rejects.toThrow(/limite/);
    });
  });

  it("indicadores contam apenas registros reais e não expõem pessoas", async () => {
    const s = (await as(db, "anon", (q) => q("select * from public.participation_stats()"))).rows[0];
    expect(Number(s.poll_votes)).toBe(1);
    expect(Number(s.poll_participants)).toBe(1);
    expect(Number(s.proposals)).toBe(1);
    expect(Number(s.meal_ideas)).toBe(1);
    expect(Number(s.meal_supports)).toBe(1);
    expect(Object.keys(s)).not.toContain("citizen_id");
  });
});
