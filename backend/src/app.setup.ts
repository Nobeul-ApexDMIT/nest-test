import { StandardSchemaValidationPipe, VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ResponseInterceptor } from './common/response.interceptor.js';
import { serveLocalFiles } from './storage/storage.module.js';

/** App-wide HTTP setup, shared by main.ts and the e2e tests. */
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix('api');
  // /api/v1/...: a controller or route can name another version.
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.useGlobalInterceptors(new ResponseInterceptor());
  serveLocalFiles(app);
}
