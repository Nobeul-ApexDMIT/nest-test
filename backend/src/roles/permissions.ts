import type { Role } from './role.entity.js';

/**
 * Every permission the code checks. Which role has which is data, edited
 * through the API; a new name here only matters once a route or service uses it.
 */
export const PERMISSIONS = [
  'users.read',
  'users.update',
  'users.delete',
  'roles.read',
  'roles.manage',
  'roles.assign',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Anything with a role: in practice, the signed-in user. */
export interface RoleHolder {
  role?: Role | null;
}

export function rolePermissions(role?: Role | null): Permission[] {
  if (!role) return [];
  // Also drops names that were stored once but no longer exist in the code.
  return PERMISSIONS.filter(
    (permission) => role.isSuper || role.permissions.includes(permission),
  );
}

export function hasPermission(
  { role }: RoleHolder,
  permission: Permission,
): boolean {
  return rolePermissions(role).includes(permission);
}

/**
 * Whether the actor holds everything `role` allows. Nobody may grant, or act
 * on someone who has, more than they have themselves: otherwise a user who
 * manages roles could make themselves an admin.
 */
export function coversRole(actor: RoleHolder, role?: Role | null): boolean {
  if (actor.role?.isSuper) return true;
  if (role?.isSuper) return false;
  return rolePermissions(role).every((name) => hasPermission(actor, name));
}
