import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  FOREIGN_KEY_VIOLATION,
  onViolation,
  UNIQUE_VIOLATION,
} from '../database/constraint-errors.js';
import { Role } from './role.entity.js';

const nameTaken = () => new ConflictException('Role name already exists');

@Injectable()
export class RolesRepository {
  constructor(
    @InjectRepository(Role) private readonly roleOrm: Repository<Role>,
  ) {}

  create(values: Pick<Role, 'name' | 'permissions'>): Promise<Role> {
    return onViolation(UNIQUE_VIOLATION, nameTaken, () =>
      this.roleOrm.save(this.roleOrm.create(values)),
    );
  }

  findAll(): Promise<Role[]> {
    return this.roleOrm.find({ order: { id: 'ASC' } });
  }

  findById(id: number): Promise<Role | null> {
    return this.roleOrm.findOneBy({ id });
  }

  findByName(name: string): Promise<Role | null> {
    return this.roleOrm.findOneBy({ name });
  }

  /** Returns false when there is no such role, or it is the built-in one. */
  async update(
    id: number,
    changes: Partial<Pick<Role, 'name' | 'permissions'>>,
  ): Promise<boolean> {
    const result = await onViolation(UNIQUE_VIOLATION, nameTaken, () =>
      this.roleOrm.update({ id, isSuper: false }, changes),
    );
    return Boolean(result.affected);
  }

  /** Returns false when there is no such role, or it is the built-in one. */
  async delete(id: number): Promise<boolean> {
    const result = await onViolation(
      FOREIGN_KEY_VIOLATION,
      () => new ConflictException('Role is still assigned to users'),
      () => this.roleOrm.delete({ id, isSuper: false }),
    );
    return Boolean(result.affected);
  }
}
