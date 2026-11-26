import { Alert } from "@/components/feedback/alert";
export function AuthSetupNotice() {
  return (
    <Alert tone="warning" title="Autenticação não configurada">
      Este ambiente ainda não está conectado ao Supabase. Os formulários estão desativados — nenhuma conta é criada ou simulada. Veja docs/setup-supabase.md.
    </Alert>
  );
}
