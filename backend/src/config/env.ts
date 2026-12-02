/**
 * Typed environment configuration validated at startup via Zod.
 * Separates public runtime knobs cleanly from secret keys and deferred mail toggles.
 */
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default("dev-only-access-secret-key-pasalos-2026"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default("dev-only-refresh-secret-key-pasalos-2026"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("12h"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("14d"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  OPEN_FOOD_FACTS_TIMEOUT_MS: z.coerce.number().int().min(300).max(3000).default(1200),
  SUPERADMIN_EMAILS: z.string().default(""),
  EMAIL_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === "true" || v === "1"),
  R2_ENDPOINT: z.string().default(""),
  R2_BUCKET: z.string().default("pasal-os"),
  R2_REGION: z.string().default("apac"),
  R2_PUBLIC_URL: z.string().default(""),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function getEnv(): AppEnv {
  return EnvSchema.parse(process.env);
}

export function isConfiguredSuperadminEmail(email: string): boolean {
  const configured = getEnv()
    .SUPERADMIN_EMAILS.split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return configured.includes(email.trim().toLowerCase());
}
