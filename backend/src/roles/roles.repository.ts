import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  FOREIGN_KEY_VIOLATION,
  onViolation,
  UNIQUE_VIOLATION,
} from '../database/constraint-errors.js';
import { Permission } from './permission.entity.js';
import { Role } from './role.entity.js';
import { setRolePermissions } from './set-role-permissions.js';

const nameTaken = () => new ConflictException('Role name already exists');

@Injectable()
export class RolesRepository {
  constructor(
    @InjectRepository(Role) private readonly roleOrm: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permissionOrm: Repository<Permission>,
  ) {}

  create(values: Pick<Role, 'name' | 'permissions'>): Promise<Role> {
    return onViolation(UNIQUE_VIOLATION, nameTaken, () =>
      this.roleOrm.save(this.roleOrm.create(values)),
    );
  }

  findAll(): Promise<Role[]> {
    return this.roleOrm.find({
      relations: { permissions: true },
      order: { id: 'ASC' },
    });
  }

  findById(id: number): Promise<Role | null> {
    return this.roleOrm.findOne({
      where: { id },
      relations: { permissions: true },
    });
  }

  findByName(name: string): Promise<Role | null> {
    return this.roleOrm.findOne({
      where: { name },
      relations: { permissions: true },
    });
  }

  findPermissions(names?: string[]): Promise<Permission[]> {
    return this.permissionOrm.find({
      where: names && { name: In(names) },
      order: { id: 'ASC' },
    });
  }

  /** Returns false when there is no such role, or it is the built-in one. */
  async update(
    id: number,
    { name, permissions }: { name?: string; permissions?: string[] },
  ): Promise<boolean> {
    return onViolation(UNIQUE_VIOLATION, nameTaken, () =>
      this.roleOrm.manager.transaction(async (manager) => {
        // Also locks the row, so two edits of one role can't mix.
        const result = await manager.update(
          Role,
          { id, isSystem: false },
          { ...(name !== undefined && { name }), updatedAt: new Date() },
        );
        if (!result.affected) return false;
        if (permissions) await setRolePermissions(manager, id, permissions);
        return true;
      }),
    );
  }

  /** Returns false when there is no such role, or it is the built-in one. */
  async delete(id: number): Promise<boolean> {
    const result = await onViolation(
      FOREIGN_KEY_VIOLATION,
      () => new ConflictException('Role is still assigned to users'),
      () => this.roleOrm.delete({ id, isSystem: false }),
    );
    return Boolean(result.affected);
  }
}
