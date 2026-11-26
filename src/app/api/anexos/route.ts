import { type NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/;

/**
 * Abre anexo privado: gera URL assinada de 60 s com o cliente do usuário.
 * Quem decide o acesso é a política RLS do bucket (dono da solicitação ou servidor do escopo).
 */
export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path") ?? "";
  if (!PATH.test(path)) return new NextResponse("Arquivo inválido.", { status: 400 });
  const db = await createSupabaseServerClient();
  if (!db) return new NextResponse("Armazenamento não configurado.", { status: 503 });
  const { data: claims } = await db.auth.getClaims();
  if (!claims?.claims?.sub) return NextResponse.redirect(new URL("/entrar", request.url));
  const { data, error } = await db.storage.from("request-attachments").createSignedUrl(path, 60);
  if (error || !data?.signedUrl) return new NextResponse("Arquivo indisponível ou sem permissão.", { status: 404 });
  const res = NextResponse.redirect(data.signedUrl);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
