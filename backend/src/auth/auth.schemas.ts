import { z } from 'zod';
import { emailSchema } from '../users/users.schemas.js';

// No strength rules here: they apply when a password is chosen, not at login.
export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(128),
});
export type Login = z.infer<typeof loginSchema>;
