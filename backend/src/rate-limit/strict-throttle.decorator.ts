import { minutes, Throttle } from '@nestjs/throttler';

/** 5 requests a minute, for login and sign-up: slows guessing and costly hashing. */
export const StrictThrottle = () =>
  Throttle({ default: { ttl: minutes(1), limit: 5 } });
