import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { minutes, ThrottlerModule } from '@nestjs/throttler';
import { UserThrottlerGuard } from './user-throttler.guard.js';

/**
 * Import after AuthModule: global guards run in import order, and this one
 * needs to know the signed-in user.
 */
@Module({
  imports: [
    ThrottlerModule.forRoot({
      // Per route. @StrictThrottle() lowers it where passwords are hashed.
      throttlers: [{ ttl: minutes(1), limit: 100 }],
      errorMessage: 'Too many requests, please try again later',
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: UserThrottlerGuard }],
})
export class RateLimitModule {}
