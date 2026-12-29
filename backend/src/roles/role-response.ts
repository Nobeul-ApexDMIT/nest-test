import { rolePermissions, type Permission } from './permissions.js';
import type { Role } from './role.entity.js';

export interface RoleResponse {
  id: number;
  name: string;
  permissions: Permission[];
  isSuper: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toRoleResponse(role: Role): RoleResponse {
  return {
    id: role.id,
    name: role.name,
    permissions: rolePermissions(role),
    isSuper: role.isSuper,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  };
}
