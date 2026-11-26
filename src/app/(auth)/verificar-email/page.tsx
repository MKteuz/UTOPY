import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";

export const metadata: Metadata = { title: "Confirme seu e-mail" };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  const shown = email && /^[^\s@]{1,64}@[^\s@]{1,190}$/.test(email) ? email : null;
  return (
    <>
      <span className="icon-circle icon-circle-lg" style={{ background: "var(--accent-soft)" }}><Icon name="check" size="lg" /></span>
      <div>
        <h1>Confirme seu e-mail</h1>
        <p className="lead">
          Se o endereço {shown ? <strong>{shown}</strong> : "informado"} puder ser usado, enviamos um link de confirmação. Abra-o no mesmo dispositivo para ativar sua conta.
        </p>
      </div>
      <ul className="divider-list text-sm">
        <li>Não chegou? Verifique a caixa de spam e aguarde alguns minutos.</li>
        <li>Já tem conta com esse e-mail? Use <Link className="link" href="/recuperar-senha">recuperar senha</Link>.</li>
      </ul>
      <Link className="btn btn-secondary btn-block btn-lg" href="/entrar">Ir para entrar</Link>
    </>
  );
}
