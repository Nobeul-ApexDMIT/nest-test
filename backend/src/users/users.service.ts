import { PasswordHasher } from '@nestjs/authentication';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StorageDisk } from '@nestjs/storage';
import { USER_AVATAR } from '../files/file-rules.js';
import { FilesRepository, type Upload } from '../files/files.repository.js';
import {
  coversRole,
  hasPermission,
  type PermissionName,
} from '../roles/permissions.js';
import { RolesRepository } from '../roles/roles.repository.js';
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
    private readonly files: FilesRepository,
    private readonly disk: StorageDisk,
  ) {}

  async toResponse(user: User): Promise<UserResponse> {
    const [response] = await this.toResponses([user]);
    return response;
  }

  /** One query for everyone's pictures, however long the list. */
  private async toResponses(users: User[]): Promise<UserResponse[]> {
    const files = await this.files.findFor(
      USER_AVATAR,
      users.map(({ id }) => id),
    );
    return users.map((user) => {
      const own = files.filter(({ ownerId }) => ownerId === user.id);
      const current = own.findLast(({ status }) => status === 'ready');
      return toUserResponse(user, {
        avatarUrl: current ? this.disk.url(current.key) : null,
        avatarStatus: own.at(-1)?.status ?? null,
      });
    });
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
    const items = await this.toResponses(rows.slice(0, limit));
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
    if (!(await this.usersRepository.delete(id))) {
      throw new NotFoundException('User not found');
    }
  }

  /** Answers before the picture is ready: avatarStatus says when it is. */
  async setAvatar(id: number, upload: Upload): Promise<UserResponse> {
    await USER_AVATAR.check(upload.buffer);
    if (!(await this.usersRepository.addAvatar(id, upload))) {
      throw new NotFoundException('User not found');
    }
    return this.toResponse(await this.getUser(id));
  }

  async removeAvatar(id: number): Promise<UserResponse> {
    if (!(await this.usersRepository.removeAvatar(id))) {
      throw new NotFoundException('User not found');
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
