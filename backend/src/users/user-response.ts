import type { User } from './user.entity.js';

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
