import { PasswordHasher } from '@nestjs/authentication';
import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersRepository } from './users.repository.js';
import {
  toUserResponse,
  type CreateUser,
  type ListUsers,
  type UpdateUser,
  type UserPage,
  type UserResponse,
} from './users.schemas.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async create({ name, email, password }: CreateUser): Promise<UserResponse> {
    const passwordHash = await this.passwordHasher.hash(password);
    return toUserResponse(
      await this.users.create({ name, email, passwordHash }),
    );
  }

  async list({ limit, cursor = 0 }: ListUsers): Promise<UserPage> {
    // One extra row tells whether there is a next page.
    const rows = await this.users.findAfter(cursor, limit + 1);
    const items = rows.slice(0, limit).map(toUserResponse);
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async findOne(id: number): Promise<UserResponse> {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return toUserResponse(user);
  }

  async update(id: number, changes: UpdateUser): Promise<UserResponse> {
    if (!(await this.users.update(id, changes))) {
      throw new NotFoundException('User not found');
    }
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    if (!(await this.users.delete(id))) {
      throw new NotFoundException('User not found');
    }
  }
}
