import type { User } from './user.entity.js';

export type UserResponse = Pick<
  User,
  'id' | 'name' | 'email' | 'createdAt' | 'updatedAt'
> & { role: { id: number; name: string } | null };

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
    role: user.role ? { id: user.role.id, name: user.role.name } : null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
