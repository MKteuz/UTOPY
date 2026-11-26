import { DataView } from "@/components/feedback/data-state";
import { SourceLine } from "@/components/layouts/public-page";
import { Tag } from "@/components/ui/tag";
import { formatDate } from "@/lib/formatting";
import { listEducationPosts, listPublicSchools, listSchoolCalendar } from "@/server/repositories/public-content";

export const CALENDAR_KIND: Record<string, string> = { school_day: "Letivo", holiday: "Feriado", recess: "Recesso", enrollment: "Matrícula", meeting: "Reunião", event: "Evento", other: "Outro" };
export const EDU_KIND: Record<string, string> = {
  enrollment_guidance: "Matrícula", project: "Projeto", activity: "Atividade", school_transport: "Transporte escolar", school_meals: "Alimentação escolar", infrastructure: "Infraestrutura",
};

export async function EducationPublic() {
  const [calendar, schools, posts] = await Promise.all([listSchoolCalendar(), listPublicSchools(), listEducationPosts()]);
  const byKind = (k: string[]) => (posts.state === "ok" ? posts.data.filter((p) => k.includes(p.kind)) : []);
  const postsState = posts.state === "ok" ? null : posts;
  const sections: { id: string; title: string; kinds: string[]; empty: string }[] = [
    { id: "matricula", title: "Matrícula", kinds: ["enrollment_guidance"], empty: "Orientações de matrícula ainda não publicadas." },
    { id: "transporte", title: "Transporte escolar", kinds: ["school_transport"], empty: "Sem comunicados de transporte escolar. Rotas individuais de estudantes nunca são publicadas." },
    { id: "alimentacao", title: "Alimentação escolar", kinds: ["school_meals"], empty: "Informações de alimentação escolar ainda não publicadas." },
    { id: "projetos", title: "Projetos e atividades", kinds: ["project", "activity", "infrastructure"], empty: "Nenhum projeto ou atividade publicado." },
  ];
  return (
    <>
      <div className="grid-2">
        <section className="panel" aria-labelledby="cal">
          <div className="panel-head"><div><h2 id="cal">Calendário escolar</h2><p>Datas publicadas pela rede municipal e pelas escolas.</p></div></div>
          <DataView result={calendar} empty="O calendário escolar ainda não foi publicado.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((e) => (
                  <li key={e.id} className="row-between">
                    <span><strong className="text-sm">{e.title}</strong><span className="text-xs muted" style={{ display: "block" }}>{formatDate(e.starts_on)}{e.ends_on !== e.starts_on ? ` a ${formatDate(e.ends_on)}` : ""}</span></span>
                    <Tag plain>{CALENDAR_KIND[e.kind] ?? e.kind}</Tag>
                  </li>
                ))}
              </ul>
            )}
          </DataView>
        </section>
        <section className="panel" aria-labelledby="esc">
          <div className="panel-head"><div><h2 id="esc">Escolas</h2><p>Diretório com contatos públicos verificados.</p></div></div>
          <DataView result={schools} empty="Nenhuma escola foi publicada no diretório.">
            {(rows) => (
              <ul className="divider-list">
                {rows.map((s) => (
                  <li key={s.id} className="stack-sm">
                    <strong>{s.name}</strong>
                    <span className="text-sm muted">{[s.address, s.public_phone, s.public_email].filter(Boolean).join(" · ") || "Contato não informado"}</span>
                    {s.stages.length > 0 && <span className="row">{s.stages.map((st) => <Tag key={st} plain>{st}</Tag>)}</span>}
                    <SourceLine source={s.source_reference} />
                  </li>
                ))}
              </ul>
            )}
          </DataView>
        </section>
      </div>
      <div className="grid-2-even">
        {sections.map((s) => {
          const items = byKind(s.kinds);
          return (
            <section key={s.id} className="panel" aria-labelledby={`edu-${s.id}`}>
              <div className="panel-head"><h2 id={`edu-${s.id}`}>{s.title}</h2></div>
              <DataView result={postsState ?? (items.length ? { state: "ok" as const, data: items } : { state: "empty" as const })} empty={s.empty} compact>
                {(rows) => (
                  <ul className="divider-list">
                    {rows.map((p) => (
                      <li key={p.id} className="stack-sm">
                        <strong>{p.title}</strong>
                        <p className="text-sm">{p.body}</p>
                        <SourceLine source={p.source_reference} updated={formatDate(p.updated_at)} />
                      </li>
                    ))}
                  </ul>
                )}
              </DataView>
            </section>
          );
        })}
      </div>
    </>
  );
}
