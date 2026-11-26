import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email({ error: "Digite um e-mail válido, como nome@exemplo.com." })).pipe(z.string().max(254));

export const passwordSchema = z
  .string()
  .min(10, { error: "Use pelo menos 10 caracteres." })
  .max(128, { error: "Use no máximo 128 caracteres." })
  .refine((v) => /[A-Za-zÀ-ÿ]/.test(v) && /\d/.test(v), { error: "Combine letras e números." });

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Digite sua senha." }).max(128),
  next: z.string().optional(),
  profile: z.enum(["cidadao", "equipe"]).default("cidadao"),
});

export const signUpSchema = z
  .object({
    fullName: z.string().trim().min(3, { error: "Digite seu nome completo." }).max(120),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal("true", { error: "É preciso aceitar os termos e o aviso de privacidade." }),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], error: "As senhas não conferem." });

export const recoverSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], error: "As senhas não conferem." });

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
