import { z } from 'zod';

/** Checked at startup: the app refuses to start with a missing or bad value. */
export const envSchema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: 'DATABASE_URL must be a postgres:// URL: see .env.example',
  }),
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET is required: see .env.example' })
    .min(32),
});
export type Env = z.infer<typeof envSchema>;
