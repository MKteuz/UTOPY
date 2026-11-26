import type { ReactNode } from "react";
import { PublicPage } from "./public-page";
import { Alert } from "@/components/feedback/alert";

/** Páginas institucionais: minutas técnicas. Não constituem parecer jurídico. */
export function InstitutionalPage({ title, slug, children, draft = true }: { title: string; slug: string; children: ReactNode; draft?: boolean }) {
  return (
    <PublicPage title={title} crumbs={[{ href: `/${slug}`, label: title }]}>
      {draft && (
        <Alert tone="warning" title="Minuta em validação">
          Texto técnico preparado pela equipe do projeto. Precisa ser revisado e aprovado pelo controlador dos dados e pela assessoria jurídica do município antes de qualquer operação oficial.
        </Alert>
      )}
      <article className="panel prose">{children}</article>
    </PublicPage>
  );
}
