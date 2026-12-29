import {
  StandardSchemaValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { ResponseInterceptor } from './common/response.interceptor.js';

/** App-wide HTTP setup, shared by main.ts and the e2e tests. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.useGlobalInterceptors(new ResponseInterceptor());
}
