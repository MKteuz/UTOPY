import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource/outfit/latin-300.css";
import "@fontsource/outfit/latin-400.css";
import "@fontsource/outfit/latin-500.css";
import "@fontsource/public-sans/latin-400.css";
import "@fontsource/public-sans/latin-500.css";
import "@fontsource/public-sans/latin-600.css";
import "@fontsource/schibsted-grotesk/latin-800.css";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/components.css";
import "@/styles/layouts.css";
import "@/styles/engagement.css";
import { THEME_SCRIPT } from "@/components/layouts/theme";
import { publicEnv } from "@/lib/env/public";

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  title: { default: "Utopy — Sua cidade. Sua voz. Seu futuro.", template: "%s · Utopy" },
  description: "Plataforma de participação cidadã, serviços e informação pública para São Lourenço da Serra (SP). Projeto em preparação; não é canal oficial da prefeitura.",
  robots: { index: false, follow: false }, // até a autorização institucional
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ecebe5" },
    { media: "(prefers-color-scheme: dark)", color: "#4a534c" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
        {children}
      </body>
    </html>
  );
}
