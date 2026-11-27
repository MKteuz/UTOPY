"use client";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { publicEnv } from "@/lib/env/public";

/** Compartilhar: usa o menu nativo do aparelho quando existe; senão copia o link. */
export function ShareButton({ path, title }: { path: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const url = new URL(path, publicEnv.NEXT_PUBLIC_APP_URL).toString();
  async function share() {
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* compartilhamento cancelado pelo usuário */ }
  }
  return (
    <span className="share-row">
      <button type="button" className="btn btn-quiet btn-sm" onClick={share}><Icon name="link" size="sm" />Compartilhar</button>
      <a className="btn btn-quiet btn-sm" href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp<span className="sr-only"> (abre em nova aba)</span></a>
      <span aria-live="polite" className="text-xs muted">{copied ? "Link copiado." : ""}</span>
    </span>
  );
}
