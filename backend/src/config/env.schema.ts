import { z } from 'zod';

/** "S3_ENDPOINT=" in .env means not set, rather than an empty value. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value === '' ? undefined : value),
    schema.optional(),
  );

/** Checked at startup: the app refuses to start with a missing or bad value. */
export const envSchema = z
  .object({
    // Production when unset, so forgetting it never enables developer features.
    APP_ENV: z
      .enum(['local', 'development', 'production'])
      .default('production'),
    // Where clients reach this server; used in the URLs of locally stored files.
    APP_URL: z
      .url({ protocol: /^https?$/ })
      .default('http://localhost:3000')
      .transform(withoutTrailingSlash),

    DB_HOST: z.string().min(1).default('localhost'),
    DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
    DB_USERNAME: z.string().min(1),
    // Empty is allowed: Laragon's postgres user has no password.
    DB_PASSWORD: z.string().default(''),
    DB_DATABASE: z.string().min(1),

    JWT_SECRET: z
      .string({ error: 'JWT_SECRET is required: see .env.example' })
      .min(32),

    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_LOCAL_DIR: z.string().min(1).default('storage/uploads'),
    S3_BUCKET: optional(z.string()),
    S3_REGION: optional(z.string()),
    S3_PUBLIC_URL: optional(
      z.url({ protocol: /^https?$/ }).transform(withoutTrailingSlash),
    ),
    // Only for S3-compatible services, such as Cloudflare R2 or MinIO.
    S3_ENDPOINT: optional(z.url({ protocol: /^https?$/ })),
  })
  .superRefine((env, context) => {
    if (env.STORAGE_DRIVER !== 's3') return;
    for (const key of ['S3_BUCKET', 'S3_REGION', 'S3_PUBLIC_URL'] as const) {
      if (!env[key]) {
        context.addIssue({
          code: 'custom',
          path: [key],
          message: 'Required when STORAGE_DRIVER is s3',
        });
      }
    }
  });
export type Env = z.infer<typeof envSchema>;

function withoutTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}
