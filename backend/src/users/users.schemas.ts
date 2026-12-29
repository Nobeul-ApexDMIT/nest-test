import { z } from 'zod';
import type { User } from './user.entity.js';

const name = z.string().trim().min(2).max(100);
// Lowercased so that the unique index treats A@x.com and a@x.com as one address.
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z
  .string()
  .min(8)
  .max(128)
  .regex(/\p{L}/u, 'Must contain at least one letter')
  .regex(/\d/, 'Must contain at least one number');

export const userIdSchema = z.coerce.number().int().positive();

// strictObject: unknown fields are a 400 rather than silently dropped.
export const createUserSchema = z.strictObject({ name, email, password });
export type CreateUser = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .strictObject({ name, email })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Nothing to update');
export type UpdateUser = z.infer<typeof updateUserSchema>;

export const listUsersSchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.coerce.number().int().positive().optional(),
});
export type ListUsers = z.infer<typeof listUsersSchema>;

export type UserResponse = Pick<
  User,
  'id' | 'name' | 'email' | 'createdAt' | 'updatedAt'
>;

export interface UserPage {
  items: UserResponse[];
  nextCursor: number | null;
}

/** Lists the public fields one by one, so a new column is private by default. */
export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
