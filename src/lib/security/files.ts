/**
 * Validação de arquivos enviados: tipo declarado, assinatura real (magic bytes) e tamanho.
 * A extensão do nome original é ignorada; o caminho final é gerado pelo servidor.
 */
export const ATTACHMENT_RULES = {
  maxBytes: 10 * 1024 * 1024,
  maxFiles: 3,
  types: {
    "image/jpeg": { ext: "jpg", sig: (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
    "image/png": { ext: "png", sig: (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
    "image/webp": { ext: "webp", sig: (b: Uint8Array) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 },
    "application/pdf": { ext: "pdf", sig: (b: Uint8Array) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 },
  },
} as const;

export type AllowedMime = keyof typeof ATTACHMENT_RULES.types;

export type FileCheck = { ok: true; mime: AllowedMime; ext: string } | { ok: false; error: string };

export function checkFileBytes(head: Uint8Array, declaredType: string, size: number): FileCheck {
  if (size <= 0) return { ok: false, error: "Arquivo vazio." };
  if (size > ATTACHMENT_RULES.maxBytes) return { ok: false, error: "Arquivo acima de 10 MB." };
  const rule = (ATTACHMENT_RULES.types as Record<string, { ext: string; sig: (b: Uint8Array) => boolean }>)[declaredType];
  if (!rule) return { ok: false, error: "Formato não aceito. Envie JPG, PNG, WebP ou PDF." };
  if (!rule.sig(head)) return { ok: false, error: "O conteúdo do arquivo não corresponde ao formato informado." };
  return { ok: true, mime: declaredType as AllowedMime, ext: rule.ext };
}

export async function checkFile(file: File): Promise<FileCheck> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  return checkFileBytes(head, file.type, file.size);
}

export function sanitizeFileName(name: string): string {
  return name.normalize("NFKC").replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 120) || "arquivo";
}
