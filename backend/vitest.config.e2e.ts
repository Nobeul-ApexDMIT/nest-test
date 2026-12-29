import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // The test files share one database, which createTestApp() wipes.
    fileParallelism: false,
    env: {
      APP_ENV: 'local',
      APP_URL: 'http://localhost:3000',
      STORAGE_DRIVER: 'local',
      STORAGE_LOCAL_DIR: join(tmpdir(), 'nestjs-sample-e2e-uploads'),
      // Host, user and password come from .env, as for the app.
      DB_DATABASE: 'nestjs_sample_test',
      JWT_SECRET: 'e2e-only-secret-that-is-long-enough',
    },
    include: ['**/*.e2e-spec.ts'],
  },
});
