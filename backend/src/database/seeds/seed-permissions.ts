import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { PermissionsSeeder } from './permissions.seeder.js';
import { SeedModule } from './seed.module.js';

/** Run with "npm run seed:permissions". Safe in production, unlike seed.ts. */
async function seedPermissions() {
  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['log', 'warn', 'error'],
  });
  try {
    const { added, removed, total } = await app.get(PermissionsSeeder).run();
    const logger = new Logger('SeedPermissions');
    logger.log(`Added: ${added.join(', ') || 'none'}`);
    logger.log(`Removed: ${removed.join(', ') || 'none'}`);
    logger.log(`The admin role now has all ${total} permissions`);
  } finally {
    await app.close();
  }
}
await seedPermissions();
