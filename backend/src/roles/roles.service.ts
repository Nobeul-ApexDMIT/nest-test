import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { coversRole, hasPermission, type RoleHolder } from './permissions.js';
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

  async findOne(id: number): Promise<RoleResponse> {
    return toRoleResponse(await this.getRole(id));
  }

  async create(actor: RoleHolder, values: CreateRole): Promise<RoleResponse> {
    assertCanGrant(actor, values.permissions);
    return toRoleResponse(await this.rolesRepository.create(values));
  }

  async update(
    actor: RoleHolder,
    id: number,
    changes: UpdateRole,
  ): Promise<RoleResponse> {
    await this.getChangeableRole(actor, id);
    assertCanGrant(actor, changes.permissions ?? []);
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

  private async getChangeableRole(actor: RoleHolder, id: number) {
    const role = await this.getRole(id);
    if (role.isSuper) {
      throw new ForbiddenException('The built-in admin role cannot be changed');
    }
    if (!coversRole(actor, role)) {
      throw new ForbiddenException(
        'This role has permissions you do not have yourself',
      );
    }
  }
}

function assertCanGrant(
  actor: RoleHolder,
  permissions: CreateRole['permissions'],
): void {
  const missing = permissions.filter((name) => !hasPermission(actor, name));
  if (missing.length > 0) {
    throw new ForbiddenException(
      `You cannot grant permissions you do not have: ${missing.join(', ')}`,
    );
  }
}
