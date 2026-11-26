"use client";
import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error.digest ?? error.message); }, [error]);
  return (
    <main className="setup-pending" id="conteudo">
      <section className="panel" role="alert">
        <span className="tag tag-danger">Erro</span>
        <h1 style={{ fontSize: "var(--text-2xl)" }}>Algo não funcionou como esperado</h1>
        <p>Nenhum dado foi alterado por esta falha. Tente novamente; se persistir, informe o código {error.digest ? <code>{error.digest}</code> : "exibido no registro do servidor"}.</p>
        <div className="row"><button className="btn btn-primary" type="button" onClick={reset}>Tentar novamente</button><Link className="btn btn-secondary" href="/">Início</Link></div>
      </section>
    </main>
  );
}
