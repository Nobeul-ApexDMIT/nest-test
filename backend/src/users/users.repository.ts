import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, QueryFailedError, Repository } from 'typeorm';
import { User } from './user.entity.js';

/** PostgreSQL's error code for breaking a unique constraint. */
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(User) private readonly userOrm: Repository<User>,
  ) {}

  create(values: Pick<User, 'name' | 'email' | 'passwordHash'>): Promise<User> {
    return rejectDuplicateEmail(this.userOrm.save(this.userOrm.create(values)));
  }

  findAfter(cursor: number, take: number): Promise<User[]> {
    return this.userOrm.find({
      where: { id: MoreThan(cursor) },
      order: { id: 'ASC' },
      take,
    });
  }

  findById(id: number): Promise<User | null> {
    return this.userOrm.findOneBy({ id });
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
    changes: Partial<Pick<User, 'name' | 'email'>>,
  ): Promise<boolean> {
    // A single UPDATE: save() would re-insert a user deleted in the meantime.
    const result = await rejectDuplicateEmail(this.userOrm.update(id, changes));
    return Boolean(result.affected);
  }

  /** Returns false when there is no such user. */
  async delete(id: number): Promise<boolean> {
    const result = await this.userOrm.delete(id);
    return Boolean(result.affected);
  }
}

/** The unique index decides, so two simultaneous requests can't both succeed. */
async function rejectDuplicateEmail<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
    ) {
      throw new ConflictException('Email already registered');
    }
    throw error;
  }
}
