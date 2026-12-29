import { Module } from '@nestjs/common';
import { AppModule } from '../../app.module.js';
import { RolesModule } from '../../roles/roles.module.js';
import { UsersModule } from '../../users/users.module.js';
import { PermissionsSeeder } from './permissions.seeder.js';
import { StaffSeeder } from './staff.seeder.js';
import { UsersSeeder } from './users.seeder.js';

@Module({
  imports: [AppModule, RolesModule, UsersModule],
  providers: [PermissionsSeeder, StaffSeeder, UsersSeeder],
})
export class SeedModule {}
