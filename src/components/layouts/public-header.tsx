"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PUBLIC_NAV } from "@/config/navigation";
import { Icon, LogoMark } from "@/components/ui/icon";
import { ThemeToggle } from "./theme";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label="Utopy, página inicial">
      <span className="brand-mark"><LogoMark /></span>
      <span className="brand-word">utopy</span>
    </Link>
  );
}

export function PublicHeader({ portal }: { portal: { href: string; label: string } | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="site-header" data-scrolled={scrolled}>
      <div className="wrap">
        <Brand />
        <nav className="site-nav" aria-label="Navegação principal">
          {PUBLIC_NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined}>{item.label}</Link>
          ))}
        </nav>
        <div className="site-actions">
          <ThemeToggle />
          {portal ? (
            <Link className="btn btn-primary hide-mobile" href={portal.href}>{portal.label}</Link>
          ) : (
            <>
              <Link className="btn btn-quiet hide-mobile" href="/entrar">Entrar</Link>
              <Link className="btn btn-primary hide-mobile" href="/cadastro">Criar conta</Link>
            </>
          )}
          <button className="icon-btn mobile-only" type="button" aria-label="Abrir menu" aria-expanded={open} aria-controls="menu-movel" onClick={() => setOpen(true)}>
            <Icon name="menu" />
          </button>
        </div>
      </div>

      {open && (
        <div className="mobile-menu" id="menu-movel">
          <button className="scrim" type="button" aria-label="Fechar menu" tabIndex={-1} onClick={() => setOpen(false)} />
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="row-between">
              <Brand />
              <button className="icon-btn" type="button" aria-label="Fechar menu" autoFocus onClick={() => setOpen(false)}><Icon name="close" /></button>
            </div>
            <nav aria-label="Navegação principal (celular)" onClick={() => setOpen(false)}>
              <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>Início</Link>
              {PUBLIC_NAV.map((item) => (
                <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined}>{item.label}</Link>
              ))}
            </nav>
            <div className="stack-sm" style={{ marginTop: "auto" }} onClick={() => setOpen(false)}>
              {portal ? (
                <Link className="btn btn-primary btn-block btn-lg" href={portal.href}>{portal.label}</Link>
              ) : (
                <>
                  <Link className="btn btn-primary btn-block btn-lg" href="/cadastro">Criar conta</Link>
                  <Link className="btn btn-outline btn-block btn-lg" href="/entrar">Entrar</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
