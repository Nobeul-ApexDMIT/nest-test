import { Can } from '@nestjs/authorization';
import type { PermissionName } from './permissions.js';
import { PermissionsPolicy } from './permissions.policy.js';

/** Lets a request through only if the user's role has this permission. */
export const RequirePermission = (permission: PermissionName) =>
  Can(PermissionsPolicy, 'has', () => [permission]);
