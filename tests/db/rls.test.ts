import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, asCommit, createUser, setupDatabase, type Db } from "./harness";

/**
 * Testes de autorização no banco (RLS + funções security definer).
 * Fixtures criadas aqui existem apenas neste banco descartável.
 */
let db: Db;
const ids: Record<string, string> = {};

async function expectDenied(p: Promise<unknown>) {
  await expect(p).rejects.toThrow();
}

beforeAll(async () => {
  db = await setupDatabase();
  for (const name of ["Ana", "Bruno", "Admin", "AtendSaude", "AtendObras", "Comunicador", "Auditor", "Diretora"]) {
    ids[name] = await createUser(db, name);
  }
  const q = (sql: string, params: unknown[] = []) => db.query(sql, params);
  const dep = async (name: string, slug: string) => (await q("insert into public.departments (name, slug) values ($1,$2) returning id", [name, slug])).rows[0].id;
  ids.saude = await dep("Secretaria A (teste)", "dep-a");
  ids.obras = await dep("Secretaria B (teste)", "dep-b");
  ids.educ = await dep("Secretaria C (teste)", "dep-c");
  ids.escola = (await q("insert into public.schools (department_id, name, source_reference) values ($1, 'Escola de teste', 'fixture') returning id", [ids.educ])).rows[0].id;
  ids.catSaude = (await q("insert into public.service_categories (kind, name, default_department_id, is_active) values ('service_request', 'Categoria A', $1, true) returning id", [ids.saude])).rows[0].id;
  ids.catObras = (await q("insert into public.service_categories (kind, name, default_department_id, is_active) values ('urban_report', 'Categoria B', $1, true) returning id", [ids.obras])).rows[0].id;
  ids.catInativa = (await q("insert into public.service_categories (kind, name, default_department_id, is_active) values ('service_request', 'Categoria inativa', $1, false) returning id", [ids.saude])).rows[0].id;

  const staff = async (user: string, role: string, dept: string | null, school: string | null = null) => {
    await q("insert into public.staff_members (user_id, status) values ($1, 'active') on conflict do nothing", [user]);
    await q("insert into public.staff_role_assignments (user_id, role_key, department_id, school_id) values ($1,$2,$3,$4)", [user, role, dept, school]);
  };
  await staff(ids.Admin!, "admin", null);
  await staff(ids.AtendSaude!, "service_desk", ids.saude!);
  await staff(ids.AtendObras!, "works_infrastructure", ids.obras!);
  await staff(ids.Comunicador!, "communication", null);
  await staff(ids.Auditor!, "auditor", null);
  await staff(ids.Diretora!, "school_director", null, ids.escola!);

  // Solicitação da Ana (rascunho → enviada) na secretaria A
  ids.reqAna = await asCommit(db, ids.Ana!, async (query) => {
    const r = await query("insert into public.service_requests (kind, category_id, citizen_id, title, description) values ('service_request', $1, $2, 'Pedido de teste', 'Descrição longa o suficiente para o teste.') returning id", [ids.catSaude, ids.Ana]);
    await query("select public.submit_service_request($1)", [r.rows[0].id]);
    return r.rows[0].id as string;
  });
  await q("insert into public.service_request_internal_notes (request_id, author_id, body) values ($1, $2, 'nota interna sigilosa')", [ids.reqAna, ids.AtendSaude]);
});

afterAll(async () => {
  await db?.end();
});

describe("perfis e cadastro", () => {
  it("cadastro público gera perfil de cidadão ativo e nenhum vínculo interno", async () => {
    const { rows } = await db.query("select citizen_status from public.profiles where id = $1", [ids.Ana]);
    expect(rows[0].citizen_status).toBe("active");
    const staff = await db.query("select 1 from public.staff_members where user_id = $1", [ids.Ana]);
    expect(staff.rowCount).toBe(0);
  });

  it("cidadão não altera a própria situação de conta", async () => {
    await expectDenied(as(db, ids.Bruno!, (q) => q("update public.profiles set citizen_status = 'blocked' where id = $1", [ids.Bruno])));
    // mas edita os próprios dados pessoais
    await as(db, ids.Bruno!, (q) => q("update public.profiles set display_name = 'Bruno S.' where id = $1", [ids.Bruno]));
  });

  it("cidadão não enxerga o perfil de outra pessoa", async () => {
    const rows = await as(db, ids.Bruno!, async (q) => (await q("select id from public.profiles where id = $1", [ids.Ana])).rows);
    expect(rows).toHaveLength(0);
  });
});

describe("autoatribuição de privilégios", () => {
  it("cidadão não cria vínculo de servidor para si", async () => {
    await expectDenied(as(db, ids.Bruno!, (q) => q("insert into public.staff_members (user_id, status) values ($1, 'active')", [ids.Bruno])));
  });
  it("cidadão não se atribui papel", async () => {
    await expectDenied(as(db, ids.Bruno!, (q) => q("select public.grant_staff_role($1, 'admin')", [ids.Bruno])));
  });
  it("nem o administrador altera os próprios papéis", async () => {
    await expectDenied(as(db, ids.Admin!, (q) => q("select public.grant_staff_role($1, 'auditor')", [ids.Admin])));
  });
  it("servidor de atendimento não concede papéis a terceiros", async () => {
    await expectDenied(as(db, ids.AtendSaude!, (q) => q("select public.grant_staff_role($1, 'admin')", [ids.AtendObras])));
  });
  it("administrador concede papel com escopo a outro servidor", async () => {
    const out = await as(db, ids.Admin!, async (q) => (await q("select public.grant_staff_role($1, 'service_desk', $2) as id", [ids.AtendObras, ids.obras])).rows);
    expect(out[0].id).toBeTruthy();
  });
});

describe("solicitações (protocolos)", () => {
  it("submissão gera número de protocolo e histórico", async () => {
    const { rows } = await db.query("select status, protocol_number from public.service_requests where id = $1", [ids.reqAna]);
    expect(rows[0].status).toBe("submitted");
    expect(rows[0].protocol_number).toMatch(/^\d{4}-\d{6}$/);
    const ev = await db.query("select event_type from public.service_request_events where request_id = $1 order by id", [ids.reqAna]);
    expect(ev.rows.map((r) => r.event_type)).toEqual(["created", "submitted"]);
  });

  it("outro cidadão e visitantes não veem a solicitação", async () => {
    expect(await as(db, ids.Bruno!, async (q) => (await q("select id from public.service_requests")).rowCount)).toBe(0);
    expect(await as(db, "anon", async (q) => (await q("select id from public.service_requests")).rowCount)).toBe(0);
  });

  it("cidadão não muda estado nem protocolo por UPDATE direto", async () => {
    await expectDenied(as(db, ids.Ana!, (q) => q("update public.service_requests set status = 'resolved' where id = $1", [ids.reqAna])));
    // Após o envio, a política de UPDATE não alcança mais a linha: nenhuma alteração ocorre.
    const changed = await as(db, ids.Ana!, async (q) => (await q("update public.service_requests set title = 'Outro título' where id = $1", [ids.reqAna])).rowCount);
    expect(changed).toBe(0);
  });

  it("categoria inativa é recusada", async () => {
    await expectDenied(as(db, ids.Ana!, (q) => q("insert into public.service_requests (kind, category_id, citizen_id, title, description) values ('service_request', $1, $2, 'Titulo', 'Descrição longa o suficiente para o teste.')", [ids.catInativa, ids.Ana])));
  });

  it("cidadão não cria solicitação em nome de outra pessoa", async () => {
    await expectDenied(as(db, ids.Bruno!, (q) => q("insert into public.service_requests (kind, category_id, citizen_id, title, description) values ('service_request', $1, $2, 'Titulo', 'Descrição longa o suficiente para o teste.')", [ids.catSaude, ids.Ana])));
  });

  it("servidor do departamento vê; servidor de outro departamento não", async () => {
    expect(await as(db, ids.AtendSaude!, async (q) => (await q("select id from public.service_requests where id = $1", [ids.reqAna])).rowCount)).toBe(1);
    expect(await as(db, ids.AtendObras!, async (q) => (await q("select id from public.service_requests where id = $1", [ids.reqAna])).rowCount)).toBe(0);
    expect(await as(db, ids.Diretora!, async (q) => (await q("select id from public.service_requests where id = $1", [ids.reqAna])).rowCount)).toBe(0);
  });

  it("notas internas nunca chegam ao cidadão", async () => {
    expect(await as(db, ids.Ana!, async (q) => (await q("select id from public.service_request_internal_notes")).rowCount)).toBe(0);
    expect(await as(db, ids.AtendSaude!, async (q) => (await q("select id from public.service_request_internal_notes")).rowCount)).toBe(1);
  });

  it("servidor fora do escopo não muda o estado; servidor do escopo segue as transições válidas", async () => {
    await expectDenied(as(db, ids.AtendObras!, (q) => q("select public.transition_service_request($1, 'triage')", [ids.reqAna])));
    await expectDenied(as(db, ids.AtendSaude!, (q) => q("select public.transition_service_request($1, 'resolved')", [ids.reqAna])));
    await as(db, ids.AtendSaude!, async (q) => {
      await q("select public.transition_service_request($1, 'triage')", [ids.reqAna]);
      const { rows } = await q("select status from public.service_requests where id = $1", [ids.reqAna]);
      expect(rows[0].status).toBe("triage");
      const n = await q("select count(*)::int as n from public.notifications where user_id = $1", [ids.Ana]);
      expect(n.rows[0].n).toBe(0); // RLS: servidor não lê notificações da cidadã
    });
  });

  it("rejeição exige justificativa", async () => {
    await expectDenied(as(db, ids.AtendSaude!, (q) => q("select public.transition_service_request($1, 'rejected', '')", [ids.reqAna])));
  });

  it("anexo de outra pessoa não é legível no storage", async () => {
    await db.query("insert into storage.objects (bucket_id, name, owner) values ('request-attachments', $1, $2)", [`${ids.reqAna}/00000000-0000-0000-0000-000000000001.pdf`, ids.Ana]);
    expect(await as(db, ids.Ana!, async (q) => (await q("select id from storage.objects")).rowCount)).toBe(1);
    expect(await as(db, ids.Bruno!, async (q) => (await q("select id from storage.objects")).rowCount)).toBe(0);
    await expectDenied(as(db, ids.Bruno!, (q) => q("insert into storage.objects (bucket_id, name, owner) values ('request-attachments', $1, $2)", [`${ids.reqAna}/00000000-0000-0000-0000-000000000002.pdf`, ids.Bruno])));
  });
});

describe("agendamento", () => {
  it("impede dupla reserva no mesmo horário", async () => {
    const svc = (await db.query("insert into public.schedulable_services (department_id, name, is_active) values ($1, 'Serviço de teste', true) returning id", [ids.saude])).rows[0].id;
    const unit = (await db.query("insert into public.service_units (department_id, name, source_reference) values ($1, 'Unidade de teste', 'fixture') returning id", [ids.saude])).rows[0].id;
    const slot = (await db.query("insert into public.appointment_slots (service_id, unit_id, starts_at, ends_at, capacity) values ($1, $2, now() + interval '2 days', now() + interval '2 days 30 minutes', 1) returning id", [svc, unit])).rows[0].id;
    await asCommit(db, ids.Ana!, (q) => q("select public.book_appointment($1)", [slot]));
    await expectDenied(as(db, ids.Bruno!, (q) => q("select public.book_appointment($1)", [slot])));
    await expectDenied(as(db, ids.Ana!, (q) => q("select public.book_appointment($1)", [slot])));
    expect(await as(db, ids.Bruno!, async (q) => (await q("select id from public.appointments")).rowCount)).toBe(0);
  });
});

describe("participação", () => {
  it("apoio único, sem autoapoio e com contador consistente", async () => {
    const topic = (await db.query("select id from public.proposal_topics limit 1")).rows[0].id;
    const prop = await asCommit(db, ids.Ana!, async (q) => (await q(
      "insert into public.proposals (author_id, topic_id, title, problem, proposal) values ($1, $2, 'Título da proposta', $3, $3) returning id",
      [ids.Ana, topic, "Texto com mais de trinta caracteres para validar."])).rows[0].id as string);
    await expectDenied(as(db, ids.Ana!, (q) => q("insert into public.proposal_supports (proposal_id, citizen_id) values ($1, $2)", [prop, ids.Ana])));
    await asCommit(db, ids.Bruno!, (q) => q("insert into public.proposal_supports (proposal_id, citizen_id) values ($1, $2)", [prop, ids.Bruno]));
    await expectDenied(as(db, ids.Bruno!, (q) => q("insert into public.proposal_supports (proposal_id, citizen_id) values ($1, $2)", [prop, ids.Bruno])));
    const { rows } = await db.query("select support_count from public.proposals where id = $1", [prop]);
    expect(rows[0].support_count).toBe(1);
    // Autor não escreve a resposta oficial nem altera o contador
    await expectDenied(as(db, ids.Ana!, (q) => q("update public.proposals set official_response = 'aprovado' where id = $1", [prop])));
    await expectDenied(as(db, ids.Ana!, (q) => q("update public.proposals set support_count = 999 where id = $1", [prop])));
    // Visitante lê a visão pública sem dados pessoais
    const pub = await as(db, "anon", async (q) => (await q("select * from public.public_proposals where id = $1", [prop])).rows);
    expect(pub[0].author_name).toBe("Ana");
    expect(Object.keys(pub[0])).not.toContain("email");
  });
});

describe("comunicação e auditoria", () => {
  it("autor não aprova o próprio aviso; outra pessoa com permissão publica", async () => {
    const notice = await asCommit(db, ids.AtendSaude!, async (q) => {
      // service_desk não tem notices.draft
      return q("insert into public.notices (title, body, author_id, department_id) values ('Aviso', 'Conteúdo do aviso com fonte.', $1, $2) returning id", [ids.AtendSaude, ids.saude]);
    }).then(() => "unexpected", () => null);
    expect(notice).toBeNull();
    const id = await asCommit(db, ids.Comunicador!, async (q) => (await q("insert into public.notices (title, body, author_id) values ('Aviso de teste', 'Conteúdo do aviso com fonte.', $1) returning id", [ids.Comunicador])).rows[0].id as string);
    await asCommit(db, ids.Comunicador!, (q) => q("select public.review_notice($1, 'submit')", [id]));
    await expectDenied(as(db, ids.Comunicador!, (q) => q("select public.review_notice($1, 'publish')", [id])));
    expect(await as(db, "anon", async (q) => (await q("select id from public.notices where id = $1", [id])).rowCount)).toBe(0);
    await asCommit(db, ids.Admin!, (q) => q("select public.review_notice($1, 'publish')", [id]));
    expect(await as(db, "anon", async (q) => (await q("select id from public.notices where id = $1", [id])).rowCount)).toBe(1);
  });

  it("auditoria: somente leitura e só para quem tem audit.read", async () => {
    expect(await as(db, ids.Auditor!, async (q) => (await q("select id from public.audit_log")).rowCount)).toBeGreaterThan(0);
    expect(await as(db, ids.AtendSaude!, async (q) => (await q("select id from public.audit_log")).rowCount)).toBe(0);
    await expectDenied(as(db, ids.Admin!, (q) => q("insert into public.audit_log (action, resource_type) values ('x', 'y')")));
    await expectDenied(as(db, ids.Auditor!, (q) => q("select public.transition_service_request($1, 'in_progress')", [ids.reqAna])));
  });

  it("visitante só vê obras publicadas", async () => {
    await db.query("insert into public.works (title, description, department_id, source_reference, created_by) values ('Obra rascunho', 'desc', $1, 'fixture', $2)", [ids.obras, ids.AtendObras]);
    expect(await as(db, "anon", async (q) => (await q("select id from public.works")).rowCount)).toBe(0);
    expect(await as(db, ids.AtendObras!, async (q) => (await q("select id from public.works")).rowCount)).toBe(1);
  });

  it("percentual de obra exige critério e fonte", async () => {
    await expectDenied(db.query("insert into public.works (title, description, department_id, source_reference, created_by, progress_percent) values ('Obra x', 'desc', $1, 'fixture', $2, 40)", [ids.obras, ids.AtendObras]));
  });
});

describe("paridade de regras TypeScript × SQL", () => {
  it("request_transition_allowed coincide com canTransition em todas as combinações", async () => {
    const { REQUEST_STATUSES, canTransition } = await import("@/domain/requests");
    for (const from of REQUEST_STATUSES) for (const to of REQUEST_STATUSES) for (const actor of ["citizen", "staff"] as const) {
      const { rows } = await db.query("select public.request_transition_allowed($1, $2, $3) as ok", [from, to, actor]);
      expect(`${from}>${to}:${actor}=${rows[0].ok}`).toBe(`${from}>${to}:${actor}=${canTransition(from, to, actor)}`);
    }
  });
});

describe("fragilidades corrigidas", () => {
  it("I1: voto não pode apontar para opção de outra enquete (voto múltiplo)", async () => {
    const poll = async (t: string) => (await db.query("insert into public.polls (title, status, created_by) values ($1, 'published', $2) returning id", [t, ids.Comunicador])).rows[0].id as string;
    const pollA = await poll("Enquete A de teste");
    const pollB = await poll("Enquete B de teste");
    const optB = (await db.query("insert into public.poll_options (poll_id, label) values ($1, 'Opção B') returning id", [pollB])).rows[0].id;
    await expectDenied(as(db, ids.Ana!, (q) => q("insert into public.poll_votes (poll_id, option_id, citizen_id) values ($1, $2, $3)", [pollA, optB, ids.Ana])));
    // voto legítimo continua funcionando
    await as(db, ids.Ana!, (q) => q("insert into public.poll_votes (poll_id, option_id, citizen_id) values ($1, $2, $3)", [pollB, optB, ids.Ana]));
  });

  it("I2: atualização em rascunho de obra publicada não é pública; publicar exige works.publish", async () => {
    const pub = (await db.query("insert into public.works (title, description, department_id, source_reference, created_by, publication_status) values ('Obra publicada', 'desc', $1, 'fixture', $2, 'published') returning id", [ids.obras, ids.AtendObras])).rows[0].id;
    const draft = (await db.query("insert into public.works (title, description, department_id, source_reference, created_by) values ('Obra em rascunho', 'desc', $1, 'fixture', $2) returning id", [ids.obras, ids.AtendObras])).rows[0].id;
    await db.query("insert into public.work_updates (work_id, title, body, occurred_on, source_reference, author_id) values ($1, 'Rascunho interno', 'texto', current_date, 'fixture', $2)", [pub, ids.AtendObras]);
    expect(await as(db, "anon", async (q) => (await q("select id from public.work_updates where work_id = $1", [pub])).rowCount)).toBe(0);
    // works_infrastructure tem works.manage mas não works.publish
    await expectDenied(as(db, ids.AtendObras!, (q) => q("insert into public.work_updates (work_id, title, body, occurred_on, source_reference, author_id, publication_status) values ($1, 'Publicada sem permissão', 'texto', current_date, 'f', $2, 'published')", [draft, ids.AtendObras])));
    // rascunho em obra já publicada deve ser permitido para quem gere a obra
    await as(db, ids.AtendObras!, (q) => q("insert into public.work_updates (work_id, title, body, occurred_on, source_reference, author_id) values ($1, 'Novo rascunho', 'texto', current_date, 'f', $2)", [pub, ids.AtendObras]));
  });

  it("I3: arquivo de documento restrito não é legível por qualquer servidor", async () => {
    await db.query("insert into public.documents (title, doc_type, origin, department_id, visibility, storage_bucket, storage_path, responsible_id) values ('Doc restrito', 'report', 'fixture', $1, 'restricted', 'internal-documents', '2026/restrito.pdf', $2)", [ids.obras, ids.Admin]);
    await db.query("insert into public.documents (title, doc_type, origin, department_id, visibility, storage_bucket, storage_path, responsible_id) values ('Doc interno', 'report', 'fixture', $1, 'internal', 'internal-documents', '2026/interno.pdf', $2)", [ids.obras, ids.Admin]);
    await db.query("insert into storage.objects (bucket_id, name, owner) values ('internal-documents', '2026/restrito.pdf', $1), ('internal-documents', '2026/interno.pdf', $1)", [ids.Admin]);
    const seen = await as(db, ids.AtendSaude!, async (q) => (await q("select name from storage.objects where bucket_id = 'internal-documents' order by name")).rows.map((r) => r.name));
    expect(seen).toEqual(["2026/interno.pdf"]);
    expect(await as(db, ids.Admin!, async (q) => (await q("select name from storage.objects where bucket_id = 'internal-documents'")).rowCount)).toBe(2);
  });

  it("I7: cidadão não troca a categoria do rascunho por uma inativa", async () => {
    const draft = await asCommit(db, ids.Bruno!, async (q) => (await q("insert into public.service_requests (kind, category_id, citizen_id, title, description) values ('service_request', $1, $2, 'Rascunho do Bruno', 'Descrição longa o suficiente para o teste.') returning id", [ids.catSaude, ids.Bruno])).rows[0].id as string);
    await expectDenied(as(db, ids.Bruno!, (q) => q("update public.service_requests set category_id = $1 where id = $2", [ids.catInativa, draft])));
    await expectDenied(as(db, ids.Bruno!, (q) => q("update public.service_requests set category_id = $1 where id = $2", [ids.catObras, draft])));
    await expectDenied(as(db, ids.Bruno!, (q) => q("update public.service_requests set school_id = $1 where id = $2", [ids.escola, draft])));
    // editar o conteúdo do próprio rascunho continua permitido
    await as(db, ids.Bruno!, (q) => q("update public.service_requests set title = 'Título revisado' where id = $1", [draft]));
  });
});
