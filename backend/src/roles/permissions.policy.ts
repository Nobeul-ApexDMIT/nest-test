import { Policy } from '@nestjs/authorization';
import {
  hasPermission,
  type Permission,
  type RoleHolder,
} from './permissions.js';

@Policy()
export class PermissionsPolicy {
  has(user: RoleHolder | null, permission: Permission): boolean {
    return !!user && hasPermission(user, permission);
  }
}
