import type { EntityManager } from 'typeorm';

/** Replaces a role's permissions. Call it inside a transaction. */
export async function setRolePermissions(
  manager: EntityManager,
  roleId: number,
  names: string[],
): Promise<void> {
  await manager.query('DELETE FROM "role_permissions" WHERE "role_id" = $1', [
    roleId,
  ]);
  await manager.query(
    `INSERT INTO "role_permissions" ("role_id", "permission_id")
     SELECT $1, "id" FROM "permissions" WHERE "name" = ANY($2)`,
    [roleId, names],
  );
}
