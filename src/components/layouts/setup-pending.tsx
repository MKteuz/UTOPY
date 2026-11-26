import Link from "next/link";
import { Icon, LogoMark } from "@/components/ui/icon";

/** Exibido nos portais autenticados quando o Supabase ainda não foi configurado. Nenhuma sessão é simulada. */
export function SetupPending({ portal }: { portal: "cidadão" | "gestão" }) {
  return (
    <main className="setup-pending" id="conteudo">
      <section className="panel" aria-labelledby="setup-title">
        <Link className="brand" href="/"><span className="brand-mark"><LogoMark /></span><span className="brand-word">utopy</span></Link>
        <span className="tag tag-warning">Configuração pendente</span>
        <h1 id="setup-title" style={{ fontSize: "var(--text-2xl)" }}>O portal de {portal} precisa de um banco de dados conectado</h1>
        <p>Este ambiente ainda não tem as variáveis do Supabase. Por segurança, o Utopy não cria sessões de demonstração nem exibe dados fictícios.</p>
        <ol>
          <li>Crie um projeto no Supabase e aplique as migrations de <code>supabase/migrations</code>.</li>
          <li>Preencha <code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (e <code>SUPABASE_SECRET_KEY</code> no servidor).</li>
          <li>Reinicie a aplicação. O passo a passo completo está em <code>docs/setup-supabase.md</code>.</li>
        </ol>
        <div className="row">
          <Link className="btn btn-primary" href="/"><Icon name="back" size="sm" />Voltar ao portal público</Link>
          <Link className="btn btn-secondary" href="/como-funciona">Como funciona</Link>
        </div>
      </section>
    </main>
  );
}

export function AccountStatusNotice({ reason }: { reason: "pending" | "blocked" | "closed" }) {
  const copy = {
    pending: { title: "Sua conta aguarda aprovação", text: "Enquanto isso, você pode ler todas as informações públicas. Avisaremos por e-mail quando o acesso for liberado." },
    blocked: { title: "Sua conta está bloqueada", text: "O acesso às funções do portal foi suspenso. O motivo está registrado; para revisão, use os canais de contato do projeto." },
    closed: { title: "Esta conta foi encerrada", text: "Não é possível usar o portal com esta conta." },
  }[reason];
  return (
    <main className="setup-pending" id="conteudo">
      <section className="panel" aria-labelledby="status-title">
        <span className={`tag ${reason === "pending" ? "tag-warning" : "tag-danger"}`}>{reason === "pending" ? "Em análise" : "Acesso suspenso"}</span>
        <h1 id="status-title" style={{ fontSize: "var(--text-2xl)" }}>{copy.title}</h1>
        <p>{copy.text}</p>
        <Link className="btn btn-primary" href="/">Ir para o portal público</Link>
      </section>
    </main>
  );
}
