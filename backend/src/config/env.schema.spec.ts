import { envSchema } from './env.schema.js';

const required = {
  DB_USERNAME: 'postgres',
  DB_DATABASE: 'app',
  JWT_SECRET: 'x'.repeat(32),
};

describe('envSchema', () => {
  it('assumes production when APP_ENV is missing, and rejects a typo', () => {
    expect(envSchema.parse(required).APP_ENV).toBe('production');
    expect(envSchema.safeParse({ ...required, APP_ENV: 'prod' }).success).toBe(
      false,
    );
  });

  it('needs the S3 settings only for the s3 driver', () => {
    const empty = { S3_BUCKET: '', S3_REGION: '', S3_PUBLIC_URL: '' };
    expect(envSchema.safeParse({ ...required, ...empty }).success).toBe(true);

    const s3 = { ...required, ...empty, STORAGE_DRIVER: 's3' };
    const result = envSchema.safeParse(s3);
    expect(result.error?.issues.map(({ path }) => path[0])).toEqual([
      'S3_BUCKET',
      'S3_REGION',
      'S3_PUBLIC_URL',
    ]);
    const complete = {
      ...s3,
      S3_BUCKET: 'pictures',
      S3_REGION: 'us-east-1',
      S3_PUBLIC_URL: 'https://cdn.example.com/',
    };
    expect(envSchema.parse(complete).S3_PUBLIC_URL).toBe(
      'https://cdn.example.com',
    );
  });
});
