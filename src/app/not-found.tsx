import Link from "next/link";
import { LogoMark } from "@/components/ui/icon";

export default function NotFound() {
  return (
    <main className="setup-pending" id="conteudo">
      <section className="panel" aria-labelledby="nf">
        <Link className="brand" href="/"><span className="brand-mark"><LogoMark /></span><span className="brand-word">utopy</span></Link>
        <h1 id="nf" style={{ fontSize: "var(--text-2xl)" }}>Página não encontrada</h1>
        <p>O endereço não existe ou você não tem acesso a este registro.</p>
        <div className="row"><Link className="btn btn-primary" href="/">Ir para o início</Link><Link className="btn btn-secondary" href="/servicos">Ver serviços</Link></div>
      </section>
    </main>
  );
}
