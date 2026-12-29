import { Policy } from '@nestjs/authorization';
import {
  hasPermission,
  type PermissionName,
  type RoleHolder,
} from './permissions.js';

@Policy()
export class PermissionsPolicy {
  has(user: RoleHolder | null, permission: PermissionName): boolean {
    return !!user && hasPermission(user, permission);
  }
}
