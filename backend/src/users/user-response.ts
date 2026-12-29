import type { FileStatus } from '../files/file.entity.js';
import type { User } from './user.entity.js';

export interface AvatarFields {
  /** The picture to show now. Stays the old one until a new one is ready. */
  avatarUrl: string | null;
  /** Of the latest upload; null without one. */
  avatarStatus: FileStatus | null;
}

export type UserResponse = Pick<
  User,
  'id' | 'name' | 'email' | 'createdAt' | 'updatedAt'
> &
  AvatarFields & {
    role: { id: number; name: string } | null;
  };

export interface UserPage {
  items: UserResponse[];
  nextCursor: number | null;
}

/** Lists the public fields one by one, so a new column is private by default. */
export function toUserResponse(
  user: User,
  { avatarUrl, avatarStatus }: AvatarFields,
): UserResponse {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role ? { id: user.role.id, name: user.role.name } : null,
    avatarUrl,
    avatarStatus,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
