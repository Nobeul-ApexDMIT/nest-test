import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, Not } from 'typeorm';
import { Permission } from '../../roles/permission.entity.js';
import { Role } from '../../roles/role.entity.js';
import { setRolePermissions } from '../../roles/set-role-permissions.js';

/**
 * Every permission in the system, by module. "read" under "users" becomes the
 * permission "users.read". After changing this list, run
 * "npm run seed:permissions" to update the database and the admin role.
 */
export const PERMISSION_MODULES = {
  users: {
    read: 'View all users',
    update: 'Edit other users',
    delete: 'Delete other users',
  },
  roles: {
    read: 'View roles and permissions',
    manage: 'Create, edit and delete roles',
    assign: "Change other users' roles",
  },
} as const;

type Modules = typeof PERMISSION_MODULES;
/** 'users.read' | 'users.update' | ... */
export type PermissionName = {
  [M in keyof Modules]: `${M}.${keyof Modules[M] & string}`;
}[keyof Modules];

export type PermissionSeed = Pick<
  Permission,
  'module' | 'name' | 'description'
>;

export const PERMISSIONS: PermissionSeed[] = Object.entries(
  PERMISSION_MODULES,
).flatMap(([module, actions]) =>
  Object.entries(actions).map(([action, description]) => ({
    module,
    name: `${module}.${action}`,
    description,
  })),
);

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
  run(list: PermissionSeed[] = PERMISSIONS): Promise<PermissionsSeedResult> {
    return this.dataSource.transaction(async (manager) => {
      const names = list.map(({ name }) => name);
      const existing = await manager.find(Permission);
      const existingNames = existing.map(({ name }) => name);

      await manager.upsert(Permission, list, ['name']);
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
