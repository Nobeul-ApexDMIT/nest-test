import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { map, type Observable } from 'rxjs';

export interface SuccessResponse<T> {
  statusCode: number;
  data: T;
}

/**
 * Wraps every successful result as { statusCode, data }. Errors don't pass
 * through here: Nest answers them as { statusCode, message, error }.
 * Skip SSE and file-streaming routes here if the app gets any.
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<
  T,
  SuccessResponse<T> | undefined
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<SuccessResponse<T> | undefined> {
    const response = context.switchToHttp().getResponse<Response>();
    return next.handle().pipe(
      map((data) =>
        // Nothing returned, e.g. a 204: keep the body empty.
        data === undefined
          ? undefined
          : { statusCode: response.statusCode, data },
      ),
    );
  }
}
