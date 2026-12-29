import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { Env } from '../../config/env.schema.js';
import { PermissionsSeeder } from './permissions.seeder.js';
import { SeedModule } from './seed.module.js';
import { StaffSeeder } from './staff.seeder.js';
import { UsersSeeder } from './users.seeder.js';

/** Run with "npm run seed". Add new seeders to SeedModule and call them here. */
async function seed() {
  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['log', 'warn', 'error'],
  });
  try {
    const config = app.get<ConfigService<Env, true>>(ConfigService);
    if (
      config.get('APP_ENV', { infer: true }) === 'production' ||
      process.env.NODE_ENV === 'production'
    ) {
      throw new Error('Refusing to seed production: the passwords are public');
    }
    const permissions = await app.get(PermissionsSeeder).run();
    const staff = await app.get(StaffSeeder).run();
    const users = await app.get(UsersSeeder).run();
    const logger = new Logger('Seed');
    logger.log(`The admin role has all ${permissions.total} permissions`);
    logger.log(`Users created: ${staff + users}`);
  } finally {
    await app.close();
  }
}
await seed();
