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
});
