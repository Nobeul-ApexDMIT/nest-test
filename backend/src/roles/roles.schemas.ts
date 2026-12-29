import { z } from 'zod';
import { idSchema } from '../common/id.schema.js';
import { PERMISSIONS } from './permissions.js';

const name = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(50)
  .regex(
    /^[a-z][a-z0-9-]*$/,
    'Use letters, numbers and dashes, starting with a letter',
  );
const permissions = z
  .array(z.enum(PERMISSIONS))
  .transform((names) => [...new Set(names)]);

export const createRoleSchema = z.strictObject({ name, permissions });
export type CreateRole = z.infer<typeof createRoleSchema>;

export const updateRoleSchema = z
  .strictObject({ name, permissions })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Nothing to update');
export type UpdateRole = z.infer<typeof updateRoleSchema>;

/** null takes the user's role away. */
export const assignRoleSchema = z.strictObject({ roleId: idSchema.nullable() });
export type AssignRole = z.infer<typeof assignRoleSchema>;
