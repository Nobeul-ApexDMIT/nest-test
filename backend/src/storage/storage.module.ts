import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { FileStorage } from './file-storage.js';
import { LocalFileStorage } from './local-file-storage.js';
import { S3FileStorage } from './s3-file-storage.js';

/** Provides the storage named by STORAGE_DRIVER. Add another driver here. */
@Module({
  providers: [
    {
      provide: FileStorage,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): FileStorage => {
        if (config.get('STORAGE_DRIVER', { infer: true }) === 's3') {
          return new S3FileStorage({
            bucket: config.getOrThrow('S3_BUCKET', { infer: true }),
            region: config.getOrThrow('S3_REGION', { infer: true }),
            publicUrl: config.getOrThrow('S3_PUBLIC_URL', { infer: true }),
            endpoint: config.get('S3_ENDPOINT', { infer: true }) || undefined,
          });
        }
        return new LocalFileStorage(
          config.get('STORAGE_LOCAL_DIR', { infer: true }),
          config.get('APP_URL', { infer: true }),
        );
      },
    },
  ],
  exports: [FileStorage],
})
export class StorageModule {}
