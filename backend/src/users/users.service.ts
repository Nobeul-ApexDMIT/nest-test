import { PasswordHasher } from '@nestjs/authentication';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  toUserResponse,
  type UserPage,
  type UserResponse,
} from './user-response.js';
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
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async create({ name, email, password }: CreateUser): Promise<UserResponse> {
    const passwordHash = await this.passwordHasher.hash(password);
    return toUserResponse(
      await this.usersRepository.create({ name, email, passwordHash }),
    );
  }

  async list({ limit, cursor = 0 }: ListUsers): Promise<UserPage> {
    // One extra row tells whether there is a next page.
    const rows = await this.usersRepository.findAfter(cursor, limit + 1);
    const items = rows.slice(0, limit).map(toUserResponse);
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async findOne(id: number): Promise<UserResponse> {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return toUserResponse(user);
  }

  async update(
    currentUserId: number,
    id: number,
    changes: UpdateUser,
  ): Promise<UserResponse> {
    assertOwnAccount(currentUserId, id);
    if (!(await this.usersRepository.update(id, changes))) {
      throw new NotFoundException('User not found');
    }
    return this.findOne(id);
  }

  async remove(currentUserId: number, id: number): Promise<void> {
    assertOwnAccount(currentUserId, id);
    if (!(await this.usersRepository.delete(id))) {
      throw new NotFoundException('User not found');
    }
  }
}

function assertOwnAccount(currentUserId: number, id: number): void {
  if (currentUserId !== id) {
    throw new ForbiddenException('You can only change your own account');
  }
}
