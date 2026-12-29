import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import {
  FOREIGN_KEY_VIOLATION,
  onViolation,
  UNIQUE_VIOLATION,
} from '../database/constraint-errors.js';
import { User } from './user.entity.js';

const emailTaken = () => new ConflictException('Email already registered');

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(User) private readonly userOrm: Repository<User>,
  ) {}

  create(values: Pick<User, 'name' | 'email' | 'passwordHash'>): Promise<User> {
    return onViolation(UNIQUE_VIOLATION, emailTaken, () =>
      this.userOrm.save(this.userOrm.create(values)),
    );
  }

  findAfter(cursor: number, take: number): Promise<User[]> {
    return this.userOrm.find({
      where: { id: MoreThan(cursor) },
      relations: { role: true },
      order: { id: 'ASC' },
      take,
    });
  }

  findById(id: number): Promise<User | null> {
    return this.userOrm.findOne({
      where: { id },
      relations: { role: { permissions: true } },
    });
  }

  /** Only for checking a password: the one query that reads the hash. */
  findCredentials(
    email: string,
  ): Promise<Pick<User, 'id' | 'passwordHash'> | null> {
    return this.userOrm.findOne({
      where: { email },
      select: { id: true, passwordHash: true },
    });
  }

  /** Returns false when there is no such user. */
  async update(
    id: number,
    changes: Partial<Pick<User, 'name' | 'email' | 'roleId'>>,
  ): Promise<boolean> {
    // A single UPDATE: save() would re-insert a user deleted in the meantime.
    const result = await onViolation(UNIQUE_VIOLATION, emailTaken, () =>
      onViolation(
        FOREIGN_KEY_VIOLATION,
        () => new NotFoundException('Role not found'),
        () => this.userOrm.update(id, changes),
      ),
    );
    return Boolean(result.affected);
  }

  /** Returns the picture they had, or null when there is no such user. */
  swapAvatar(
    id: number,
    avatarKey: string | null,
  ): Promise<{ previousKey: string | null } | null> {
    return this.userOrm.manager.transaction(async (manager) => {
      // Locked, so two uploads at once can't both miss a file to clean up.
      const user = await manager.findOne(User, {
        where: { id },
        select: { id: true, avatarKey: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) return null;
      await manager.update(User, id, { avatarKey });
      return { previousKey: user.avatarKey };
    });
  }

  /** Returns the picture they had, or null when there is no such user. */
  async delete(id: number): Promise<{ avatarKey: string | null } | null> {
    const result = await this.userOrm
      .createQueryBuilder()
      .delete()
      .where({ id })
      .returning('avatar_key')
      .execute();
    const [row] = result.raw as { avatar_key: string | null }[];
    return row ? { avatarKey: row.avatar_key } : null;
  }
}
