import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { User } from '../users/user.entity.js';

/** Counts requests per signed-in user, or per IP address on public routes. */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: {
    user?: User | null;
    ip: string;
  }): Promise<string> {
    return req.user ? `user:${req.user.id}` : super.getTracker(req);
  }
}
