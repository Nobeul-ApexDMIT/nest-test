import { randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  coversRole,
  hasPermission,
  type PermissionName,
} from '../roles/permissions.js';
import { RolesRepository } from '../roles/roles.repository.js';
import { FileStorage } from '../storage/file-storage.js';
import { toAvatarImage } from './avatar-image.js';
import {
  toUserResponse,
  type UserPage,
  type UserResponse,
} from './user-response.js';
import type { User } from './user.entity.js';
import { UsersRepository } from './users.repository.js';
import {
  type CreateUser,
  type ListUsers,
  type UpdateUser,
} from './users.schemas.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly rolesRepository: RolesRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly storage: FileStorage,
  ) {}

  toResponse(user: User): UserResponse {
    return toUserResponse(
      user,
      user.avatarKey ? this.storage.url(user.avatarKey) : null,
    );
  }

  async create({ name, email, password }: CreateUser): Promise<UserResponse> {
    const passwordHash = await this.passwordHasher.hash(password);
    return this.toResponse(
      await this.usersRepository.create({ name, email, passwordHash }),
    );
  }

  async list({ limit, cursor = 0 }: ListUsers): Promise<UserPage> {
    // One extra row tells whether there is a next page.
    const rows = await this.usersRepository.findAfter(cursor, limit + 1);
    const items = rows.slice(0, limit).map((user) => this.toResponse(user));
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async findOne(actor: User, id: number): Promise<UserResponse> {
    if (actor.id !== id) assertPermission(actor, 'users.read');
    return this.toResponse(await this.getUser(id));
  }

  async update(
    actor: User,
    id: number,
    changes: UpdateUser,
  ): Promise<UserResponse> {
    await this.assertCanChange(actor, id, 'users.update');
    return this.save(id, changes);
  }

  async remove(actor: User, id: number): Promise<void> {
    await this.assertCanChange(actor, id, 'users.delete');
    const deleted = await this.usersRepository.delete(id);
    if (!deleted) throw new NotFoundException('User not found');
    if (deleted.avatarKey) await this.storage.deleteQuietly(deleted.avatarKey);
  }

  async setAvatar(id: number, upload: Buffer): Promise<UserResponse> {
    const image = await toAvatarImage(upload);
    // A new name each time, so browsers never show a cached old picture.
    const key = `avatars/${randomUUID()}.webp`;
    await this.storage.put(key, image);
    return this.replaceAvatar(id, key);
  }

  removeAvatar(id: number): Promise<UserResponse> {
    return this.replaceAvatar(id, null);
  }

  private async replaceAvatar(
    id: number,
    key: string | null,
  ): Promise<UserResponse> {
    let swapped: Awaited<ReturnType<UsersRepository['swapAvatar']>> = null;
    try {
      swapped = await this.usersRepository.swapAvatar(id, key);
    } finally {
      // Not saved on the user, so nothing refers to the new file.
      if (!swapped && key) await this.storage.deleteQuietly(key);
    }
    if (!swapped) throw new NotFoundException('User not found');
    if (swapped.previousKey) {
      await this.storage.deleteQuietly(swapped.previousKey);
    }
    return this.toResponse(await this.getUser(id));
  }

  async assignRole(
    actor: User,
    id: number,
    roleId: number | null,
  ): Promise<UserResponse> {
    // Also keeps the last admin from locking everyone out by accident.
    if (actor.id === id) {
      throw new ForbiddenException('You cannot change your own role');
    }
    await this.assertCanChange(actor, id, 'roles.assign');
    if (roleId !== null) {
      const role = await this.rolesRepository.findById(roleId);
      if (!role) throw new NotFoundException('Role not found');
      if (!coversRole(actor, role)) {
        throw new ForbiddenException(
          'This role has permissions you do not have yourself',
        );
      }
    }
    return this.save(id, { roleId });
  }

  private async getUser(id: number): Promise<User> {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private async save(
    id: number,
    changes: Partial<Pick<User, 'name' | 'email' | 'roleId'>>,
  ): Promise<UserResponse> {
    if (!(await this.usersRepository.update(id, changes))) {
      throw new NotFoundException('User not found');
    }
    return this.toResponse(await this.getUser(id));
  }

  /** Your own account, or with the permission, anyone's who has no more access than you. */
  private async assertCanChange(
    actor: User,
    id: number,
    permission: PermissionName,
  ): Promise<void> {
    if (actor.id === id) return;
    assertPermission(actor, permission);
    const user = await this.getUser(id);
    if (!coversRole(actor, user.role)) {
      throw new ForbiddenException(
        'This user has permissions you do not have yourself',
      );
    }
  }
}

function assertPermission(actor: User, permission: PermissionName): void {
  if (!hasPermission(actor, permission)) {
    throw new ForbiddenException('You can only access your own account');
  }
}
