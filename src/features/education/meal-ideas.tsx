import Link from "next/link";
import { DataView } from "@/components/feedback/data-state";
import { ActionForm } from "@/components/ui/action-form";
import { TextArea, TextField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { SubmitButton } from "@/components/ui/submit-button";
import { Tag } from "@/components/ui/tag";
import { formatInteger } from "@/lib/formatting";
import { suggestMealIdeaAction, toggleMealSupportAction } from "@/server/actions/engagement";
import { getParticipant } from "@/server/auth/participant";
import { listMealIdeas, listMyMealSupports } from "@/server/repositories/engagement";

/** Ideias da comunidade para a alimentação escolar — nunca apresentadas como cardápio oficial. */
export async function MealIdeas() {
  const [ideas, who] = await Promise.all([listMealIdeas(), getParticipant()]);
  const mine = who.userId ? await listMyMealSupports(who.userId) : null;
  const supported = new Set(mine?.state === "ok" ? mine.data.map((s) => s.idea_id) : []);
  return (
    <div className="grid-2">
      <section className="panel" aria-labelledby="ideias">
        <div className="panel-head">
          <div>
            <h2 id="ideias">Sugestões de refeições</h2>
            <p>Propostas comunitárias, sujeitas à avaliação de nutricionistas e às necessidades de cada faixa etária. Não são o cardápio oficial da Prefeitura.</p>
          </div>
        </div>
        <DataView result={ideas} empty="Nenhuma sugestão publicada ainda.">
          {(rows) => (
            <ul className="divider-list">
              {rows.map((m) => (
                <li key={m.id} className="stack-sm">
                  <span className="row-between" style={{ alignItems: "flex-start" }}>
                    <strong>{m.title}</strong>
                    <Tag plain>{m.origin === "platform" ? "Sugestão inicial do Utopy" : `Enviada por ${m.author_name ?? "Cidadão"}`}</Tag>
                  </span>
                  <p className="text-sm">{m.description}</p>
                  <span className="row">
                    <span className="row text-sm muted" style={{ gap: 6 }}><Icon name="heart" size="sm" />{formatInteger(m.support_count)} {m.support_count === 1 ? "apoio" : "apoios"}</span>
                    {who.state === "citizen" && (
                      <form action={toggleMealSupportAction}>
                        <input type="hidden" name="ideaId" value={m.id} />
                        <input type="hidden" name="supported" value={String(supported.has(m.id))} />
                        <SubmitButton size="sm" variant={supported.has(m.id) ? "secondary" : "outline"} pendingLabel="Salvando…">{supported.has(m.id) ? "Retirar apoio" : "Apoiar"}</SubmitButton>
                      </form>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DataView>
        {who.state === "anonymous" && <p className="text-sm" style={{ marginTop: 14 }}><Link className="link" href="/entrar?next=%2Feducacao">Entre</Link> para apoiar ou sugerir ideias.</p>}
      </section>
      <section className="panel panel-muted" aria-labelledby="sugerir">
        <div className="panel-head"><div><h2 id="sugerir">Sugerir uma ideia</h2><p>Sua sugestão aparece depois da moderação, com seu nome de exibição.</p></div></div>
        {who.state === "citizen" ? (
          <ActionForm action={suggestMealIdeaAction} resetOnSuccess>
            <TextField id="meal-title" name="title" label="Ideia" maxLength={120} hint="Ex.: Mais preparações com mandioca" />
            <TextArea id="meal-desc" name="description" label="Descreva a sugestão" rows={4} maxLength={600} hint="Entre 20 e 600 caracteres. Não cite crianças nem escolas específicas." />
            <div><SubmitButton pendingLabel="Enviando…">Enviar sugestão</SubmitButton></div>
          </ActionForm>
        ) : who.state === "anonymous" ? (
          <p className="text-sm"><Link className="btn btn-primary btn-sm" href="/entrar?next=%2Feducacao">Entrar para sugerir</Link></p>
        ) : <p className="text-sm muted">Sua conta não pode enviar sugestões no momento.</p>}
      </section>
    </div>
  );
}
