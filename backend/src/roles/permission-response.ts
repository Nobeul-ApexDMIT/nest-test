import type { Permission } from './permission.entity.js';

export interface PermissionGroup {
  module: string;
  permissions: Pick<Permission, 'id' | 'name' | 'description'>[];
}

/** One group per module, in the order the modules first appear. */
export function groupByModule(permissions: Permission[]): PermissionGroup[] {
  const groups = new Map<string, PermissionGroup>();
  for (const { id, module, name, description } of permissions) {
    const group = groups.get(module) ?? { module, permissions: [] };
    group.permissions.push({ id, name, description });
    groups.set(module, group);
  }
  return [...groups.values()];
}
