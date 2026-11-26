import Link from "next/link";
import { PUBLIC_FOOTER } from "@/config/navigation";
import { LogoMark } from "@/components/ui/icon";

export function PublicFooter({ authorized }: { authorized: boolean }) {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div className="stack-sm">
            <Link className="brand" href="/"><span className="brand-mark"><LogoMark /></span><span className="brand-word">utopy</span></Link>
            <p className="text-sm muted" style={{ maxWidth: "38ch" }}>Sua cidade. Sua voz. Seu futuro. Plataforma cívica pensada para São Lourenço da Serra (SP).</p>
          </div>
          <nav aria-labelledby="f-info"><h2 id="f-info">Informação pública</h2><ul>{PUBLIC_FOOTER.informacao.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul></nav>
          <nav aria-labelledby="f-part"><h2 id="f-part">Participar</h2><ul>{PUBLIC_FOOTER.participar.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul></nav>
          <nav aria-labelledby="f-inst"><h2 id="f-inst">Institucional</h2><ul>{PUBLIC_FOOTER.institucional.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul></nav>
        </div>
        <div className="footer-note">
          <span>
            {authorized
              ? "Canal autorizado pela administração municipal conforme referência publicada em Configurações institucionais."
              : "Projeto em preparação. O Utopy ainda não é um canal oficial da Prefeitura de São Lourenço da Serra e não substitui os canais oficiais de atendimento."}
          </span>
          <span>© {new Date().getFullYear()} Utopy</span>
        </div>
      </div>
    </footer>
  );
}
