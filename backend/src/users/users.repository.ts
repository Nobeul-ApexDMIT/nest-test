import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, MoreThan, Repository } from 'typeorm';
import {
  FOREIGN_KEY_VIOLATION,
  onViolation,
  UNIQUE_VIOLATION,
} from '../database/constraint-errors.js';
import { USER_AVATAR } from '../files/file-rules.js';
import { FilesRepository, type Upload } from '../files/files.repository.js';
import { User } from './user.entity.js';

const emailTaken = () => new ConflictException('Email already registered');

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(User) private readonly userOrm: Repository<User>,
    private readonly files: FilesRepository,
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

  /** These three return false when there is no such user. */
  async addAvatar(id: number, upload: Upload): Promise<boolean> {
    const found = await this.whileLocked(id, (manager) =>
      this.files.add(manager, USER_AVATAR, id, upload),
    );
    if (found) this.files.startJobs();
    return found;
  }

  removeAvatar(id: number): Promise<boolean> {
    return this.whileLocked(id, (manager) =>
      this.files.remove(manager, USER_AVATAR, id),
    );
  }

  delete(id: number): Promise<boolean> {
    return this.whileLocked(id, async (manager) => {
      await this.files.removeAll(manager, USER_AVATAR.ownerType, id);
      await manager.delete(User, id);
    });
  }

  /** The lock keeps a file from being added to a user who is being deleted. */
  private whileLocked(
    id: number,
    work: (manager: EntityManager) => Promise<void>,
  ): Promise<boolean> {
    return this.userOrm.manager.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { id },
        select: { id: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) return false;
      await work(manager);
      return true;
    });
  }
}
