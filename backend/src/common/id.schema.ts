import { z } from 'zod';

// Id columns are 32-bit integers: PostgreSQL fails on anything larger.
const MAX_ID = 2147483647;

/** An id in a JSON body. */
export const idSchema = z.number().int().positive().max(MAX_ID);

/** An id in a path or query string, where every value arrives as text. */
export const idParamSchema = z.coerce.number().pipe(idSchema);
