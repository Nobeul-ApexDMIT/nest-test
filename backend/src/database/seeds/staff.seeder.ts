import { ConflictException, Injectable } from '@nestjs/common';
import type { PermissionName } from '../../roles/permissions.js';
import type { Role } from '../../roles/role.entity.js';
import { RolesRepository } from '../../roles/roles.repository.js';
import { UsersRepository } from '../../users/users.repository.js';
import { UsersService } from '../../users/users.service.js';
import { SEED_PASSWORD } from './users.seeder.js';

const SUPPORT_PERMISSIONS: PermissionName[] = ['users.read', 'users.update'];

/** Run after PermissionsSeeder. A "support" role, and one user for each of admin and support. */
@Injectable()
export class StaffSeeder {
  constructor(
    private readonly rolesRepository: RolesRepository,
    private readonly usersRepository: UsersRepository,
    private readonly usersService: UsersService,
  ) {}

  /** Adds what is missing and returns how many users. Safe to run again. */
  async run(): Promise<number> {
    const admin = await this.rolesRepository.findByName('admin');
    if (!admin) throw new Error('The built-in admin role is missing');
    const support =
      (await this.rolesRepository.findByName('support')) ??
      (await this.rolesRepository.create({
        name: 'support',
        permissions:
          await this.rolesRepository.findPermissions(SUPPORT_PERMISSIONS),
      }));
    return (
      Number(await this.addUser('Admin User', 'admin@example.com', admin)) +
      Number(await this.addUser('Support User', 'support@example.com', support))
    );
  }

  private async addUser(
    name: string,
    email: string,
    role: Role,
  ): Promise<boolean> {
    try {
      const user = await this.usersService.create({
        name,
        email,
        password: SEED_PASSWORD,
      });
      await this.usersRepository.update(user.id, { roleId: role.id });
      return true;
    } catch (error) {
      // Already there: never raise the role of an account we didn't create.
      if (error instanceof ConflictException) return false;
      throw error;
    }
  }
}
