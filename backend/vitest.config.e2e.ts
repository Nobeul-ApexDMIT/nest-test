import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // A fresh in-memory database for every app a test creates.
    env: {
      DATABASE_FILE: ':memory:',
      JWT_SECRET: 'e2e-only-secret-that-is-long-enough',
    },
    include: ['**/*.e2e-spec.ts'],
  },
});
