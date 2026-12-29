import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, Not } from 'typeorm';
import { Permission } from '../../roles/permission.entity.js';
import { Role } from '../../roles/role.entity.js';
import { setRolePermissions } from '../../roles/set-role-permissions.js';

/**
 * Every permission in the system. After changing this list, run
 * "npm run seed:permissions" to update the database and the admin role.
 */
export const PERMISSIONS = [
  { name: 'users.read', description: 'View all users' },
  { name: 'users.update', description: 'Edit other users' },
  { name: 'users.delete', description: 'Delete other users' },
  { name: 'roles.read', description: 'View roles and permissions' },
  { name: 'roles.manage', description: 'Create, edit and delete roles' },
  { name: 'roles.assign', description: "Change other users' roles" },
] as const;

export interface PermissionsSeedResult {
  added: string[];
  removed: string[];
  total: number;
}

@Injectable()
export class PermissionsSeeder {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * Makes the permissions table match the list, then gives the admin role all
   * of it. Other roles never gain anything; they only lose what no longer
   * exists. One transaction, so a failure changes nothing.
   */
  run(
    list: readonly { name: string; description: string }[] = PERMISSIONS,
  ): Promise<PermissionsSeedResult> {
    return this.dataSource.transaction(async (manager) => {
      const names = list.map(({ name }) => name);
      const existing = await manager.find(Permission);
      const existingNames = existing.map(({ name }) => name);

      await manager.upsert(Permission, [...list], ['name']);
      // Also takes them away from every role (ON DELETE CASCADE).
      await manager.delete(Permission, { name: Not(In(names)) });

      const admin = await manager.findOneBy(Role, { isSystem: true });
      if (!admin) throw new Error('The built-in admin role is missing');
      await setRolePermissions(manager, admin.id, names);

      return {
        added: names.filter((name) => !existingNames.includes(name)),
        removed: existingNames.filter((name) => !names.includes(name)),
        total: names.length,
      };
    });
  }
}
