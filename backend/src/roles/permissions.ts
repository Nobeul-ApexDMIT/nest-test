import type { PERMISSIONS } from '../database/seeds/permissions.seeder.js';
import type { Role } from './role.entity.js';

/** The names in PermissionsSeeder, so a misspelt one in a check doesn't compile. */
export type PermissionName = (typeof PERMISSIONS)[number]['name'];

/** Anything with a role: in practice, the signed-in user. */
export interface RoleHolder {
  role?: Role | null;
}

/** What the database says this role may do; the admin role gets no shortcut. */
export function rolePermissions(role?: Role | null): string[] {
  return role ? role.permissions.map(({ name }) => name).sort() : [];
}

export function hasPermission({ role }: RoleHolder, name: string): boolean {
  return rolePermissions(role).includes(name);
}

/**
 * Whether the actor holds everything `role` allows. Nobody may grant, or act
 * on someone who has, more than they have themselves: otherwise a user who
 * manages roles could make themselves an admin. Only admins may act on admins.
 */
export function coversRole(actor: RoleHolder, role?: Role | null): boolean {
  if (role?.isSystem && !actor.role?.isSystem) return false;
  return rolePermissions(role).every((name) => hasPermission(actor, name));
}
