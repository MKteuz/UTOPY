import Link from "next/link";
import { Icon, LogoMark } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/layouts/theme";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-aside">
        <div className="row-between">
          <Link className="brand" href="/" aria-label="Utopy, voltar ao início"><span className="brand-mark"><LogoMark /></span><span className="brand-word">utopy</span></Link>
        </div>
        <div className="stack-lg hide-compact">
          <p className="auth-claim">Sua cidade.<br />Sua voz.</p>
          <ul className="auth-points">
            <li><span className="icon-circle"><Icon name="inbox" size="sm" /></span><span><strong>Protocolos com histórico</strong><br />Abra solicitações e acompanhe cada mudança de situação.</span></li>
            <li><span className="icon-circle"><Icon name="lock" size="sm" /></span><span><strong>Seus dados, protegidos</strong><br />Localização opcional e nada exposto publicamente por padrão.</span></li>
            <li><span className="icon-circle"><Icon name="users" size="sm" /></span><span><strong>Equipe municipal por convite</strong><br />Servidores não se cadastram aqui: o acesso é concedido por administrador.</span></li>
          </ul>
        </div>
        <p className="text-xs hide-compact">Projeto em preparação. Não é canal oficial da prefeitura.</p>
        <svg className="auth-contour" viewBox="0 0 200 200" aria-hidden="true">
          {[90, 74, 58, 42, 26].map((r, i) => (<path key={r} d={`M${100 - r} 100a${r} ${r * 0.82} ${i * 6} 1 0 ${r * 2} 0a${r} ${r * 0.82} ${i * 6} 1 0 -${r * 2} 0`} fill="none" stroke="currentColor" strokeWidth="1.2" />))}
        </svg>
      </aside>
      <main className="auth-main" id="conteudo" tabIndex={-1}>
        <div className="auth-card">
          <div className="auth-top">
            <Link className="btn btn-quiet btn-sm" href="/"><Icon name="back" size="sm" />Início</Link>
            <ThemeToggle />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
