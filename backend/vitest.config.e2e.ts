import { realpathSync } from 'node:fs';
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
      // Windows may give a short name (USER~1), which the storage disk refuses.
      STORAGE_LOCAL_DIR: join(
        realpathSync.native(tmpdir()),
        'nestjs-sample-e2e-uploads',
      ),
      // Host, user and password come from .env, as for the app.
      DB_DATABASE: 'nestjs_sample_test',
      JWT_SECRET: 'e2e-only-secret-that-is-long-enough',
    },
    include: ['**/*.e2e-spec.ts'],
  },
});
