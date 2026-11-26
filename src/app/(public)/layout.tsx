import { PublicHeader } from "@/components/layouts/public-header";
import { PublicFooter } from "@/components/layouts/public-footer";
import { getViewer } from "@/server/auth/session";
import { getInstitutionalSettings } from "@/server/repositories/public-content";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [viewer, settings] = await Promise.all([getViewer(), getInstitutionalSettings()]);
  const portal =
    viewer.kind === "user"
      ? viewer.staff?.status === "active" ? { href: "/gestao", label: "Portal de gestão" } : { href: "/cidadao", label: "Meu portal" }
      : null;
  const authorized = settings.state === "ok" && settings.data.channel_authorized;
  return (
    <>
      <PublicHeader portal={portal} />
      <main id="conteudo" tabIndex={-1}>{children}</main>
      <PublicFooter authorized={authorized} />
    </>
  );
}
