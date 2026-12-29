import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  LocalDisk,
  S3Disk,
  StorageDisk,
  StorageModule as NestStorageModule,
} from '@nestjs/storage';
import type { Env } from '../config/env.schema.js';

const URL_PREFIX = '/uploads';
const CACHE_SECONDS = 365 * 24 * 60 * 60;

/** Files never change once stored (a new one gets a new key), so browsers may keep them. */
export const CACHE_CONTROL = `public, max-age=${CACHE_SECONDS}, immutable`;

/** Inject StorageDisk anywhere: it is the disk named by STORAGE_DRIVER. */
export const StorageModule = NestStorageModule.forRootAsync({
  inject: [ConfigService],
  useFactory: (config: ConfigService<Env, true>) => ({
    disks: { public: createDisk(config) },
  }),
});

export function createDisk(config: ConfigService<Env, true>): StorageDisk {
  if (config.get('STORAGE_DRIVER', { infer: true }) === 's3') {
    const endpoint = config.get('S3_ENDPOINT', { infer: true }) || undefined;
    // Credentials come from AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.
    return new S3Disk({
      bucket: config.getOrThrow('S3_BUCKET', { infer: true }),
      region: config.getOrThrow('S3_REGION', { infer: true }),
      publicUrl: config.getOrThrow('S3_PUBLIC_URL', { infer: true }),
      endpoint,
      forcePathStyle: endpoint !== undefined,
    });
  }
  return new LocalDisk({
    root: config.get('STORAGE_LOCAL_DIR', { infer: true }),
    publicUrl: config.get('APP_URL', { infer: true }) + URL_PREFIX,
  });
}

/** Makes local files available under /uploads. S3 serves its own. */
export function serveLocalFiles(app: NestExpressApplication): void {
  const disk = app.get(StorageDisk, { strict: false });
  if (!(disk instanceof LocalDisk)) return;
  app.useStaticAssets(disk.root, {
    prefix: URL_PREFIX,
    index: false,
    immutable: true,
    maxAge: CACHE_SECONDS * 1000,
    setHeaders: (response) =>
      response.setHeader('X-Content-Type-Options', 'nosniff'),
  });
}
