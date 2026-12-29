import { z } from 'zod';

const name = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .regex(/^\P{Cc}*$/u, 'Must not contain control characters');
// Lowercased so that the unique index treats A@x.com and a@x.com as one address.
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());
const password = z
  .string()
  .min(8)
  .max(128)
  .regex(/\p{L}/u, 'Must contain at least one letter')
  .regex(/\d/, 'Must contain at least one number');

// The column is a 32-bit integer: PostgreSQL fails on anything larger.
export const userIdSchema = z.coerce.number().int().positive().max(2147483647);

// strictObject: unknown fields are a 400 rather than silently dropped.
export const createUserSchema = z.strictObject({
  name,
  email: emailSchema,
  password,
});
export type CreateUser = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .strictObject({ name, email: emailSchema })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Nothing to update');
export type UpdateUser = z.infer<typeof updateUserSchema>;

export const listUsersSchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: userIdSchema.optional(),
});
export type ListUsers = z.infer<typeof listUsersSchema>;
