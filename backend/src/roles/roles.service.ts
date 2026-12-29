import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { coversRole, hasPermission, type RoleHolder } from './permissions.js';
import { groupByModule, type PermissionGroup } from './permission-response.js';
import type { Permission } from './permission.entity.js';
import { toRoleResponse, type RoleResponse } from './role-response.js';
import type { Role } from './role.entity.js';
import { RolesRepository } from './roles.repository.js';
import type { CreateRole, UpdateRole } from './roles.schemas.js';

@Injectable()
export class RolesService {
  constructor(private readonly rolesRepository: RolesRepository) {}

  async list(): Promise<RoleResponse[]> {
    return (await this.rolesRepository.findAll()).map(toRoleResponse);
  }

  async listPermissions(): Promise<PermissionGroup[]> {
    return groupByModule(await this.rolesRepository.findPermissions());
  }

  async findOne(id: number): Promise<RoleResponse> {
    return toRoleResponse(await this.getRole(id));
  }

  async create(
    actor: RoleHolder,
    { name, permissions }: CreateRole,
  ): Promise<RoleResponse> {
    const granted = await this.getGrantable(actor, permissions);
    return toRoleResponse(
      await this.rolesRepository.create({ name, permissions: granted }),
    );
  }

  async update(
    actor: RoleHolder,
    id: number,
    changes: UpdateRole,
  ): Promise<RoleResponse> {
    await this.getChangeableRole(actor, id);
    if (changes.permissions) {
      await this.getGrantable(actor, changes.permissions);
    }
    if (!(await this.rolesRepository.update(id, changes))) {
      throw new NotFoundException('Role not found');
    }
    return this.findOne(id);
  }

  async remove(actor: RoleHolder, id: number): Promise<void> {
    await this.getChangeableRole(actor, id);
    if (!(await this.rolesRepository.delete(id))) {
      throw new NotFoundException('Role not found');
    }
  }

  private async getRole(id: number): Promise<Role> {
    const role = await this.rolesRepository.findById(id);
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  /** The permissions with these names, if they exist and the actor has them. */
  private async getGrantable(
    actor: RoleHolder,
    names: string[],
  ): Promise<Permission[]> {
    const found = await this.rolesRepository.findPermissions(names);
    const known = new Set(found.map(({ name }) => name));
    const unknown = names.filter((name) => !known.has(name));
    if (unknown.length > 0) {
      throw new BadRequestException(
        `Unknown permissions: ${unknown.join(', ')}`,
      );
    }
    const missing = names.filter((name) => !hasPermission(actor, name));
    if (missing.length > 0) {
      throw new ForbiddenException(
        `You cannot grant permissions you do not have: ${missing.join(', ')}`,
      );
    }
    return found;
  }

  private async getChangeableRole(actor: RoleHolder, id: number) {
    const role = await this.getRole(id);
    if (role.isSystem) {
      throw new ForbiddenException('The built-in admin role cannot be changed');
    }
    if (!coversRole(actor, role)) {
      throw new ForbiddenException(
        'This role has permissions you do not have yourself',
      );
    }
  }
}
