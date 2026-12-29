import { z } from 'zod';

/** Checked at startup: the app refuses to start with a missing or bad value. */
export const envSchema = z.object({
  // Production when unset, so forgetting it never enables developer features.
  APP_ENV: z.enum(['local', 'development', 'production']).default('production'),
  DB_HOST: z.string().min(1).default('localhost'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  DB_USERNAME: z.string().min(1),
  // Empty is allowed: Laragon's postgres user has no password.
  DB_PASSWORD: z.string().default(''),
  DB_DATABASE: z.string().min(1),
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET is required: see .env.example' })
    .min(32),
});
export type Env = z.infer<typeof envSchema>;
