import { QueryFailedError } from 'typeorm';

/** PostgreSQL's error codes for broken constraints. */
export const UNIQUE_VIOLATION = '23505';
export const FOREIGN_KEY_VIOLATION = '23503';

/**
 * Runs a write and throws `toError()` when it breaks that kind of constraint.
 * The database decides, so two simultaneous requests can't both succeed.
 */
export async function onViolation<T>(
  code: typeof UNIQUE_VIOLATION | typeof FOREIGN_KEY_VIOLATION,
  toError: () => Error,
  write: () => Promise<T>,
): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string }).code === code
    ) {
      throw toError();
    }
    throw error;
  }
}
