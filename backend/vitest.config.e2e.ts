import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // The test files share one database, which createTestApp() wipes.
    fileParallelism: false,
    env: {
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        'postgres://postgres@localhost:5432/nestjs_sample_test',
      JWT_SECRET: 'e2e-only-secret-that-is-long-enough',
    },
    include: ['**/*.e2e-spec.ts'],
  },
});
