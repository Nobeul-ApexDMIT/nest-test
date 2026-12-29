import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PermissionsSeeder } from './../src/database/seeds/permissions.seeder.js';

/** The real app on an empty, freshly migrated test database. */
export async function createTestApp(): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 })) // cheap hashes keep tests fast
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);

  const dataSource = app.get(DataSource);
  const database = String(
    dataSource.options.database ?? dataSource.driver.database,
  );
  if (!database.endsWith('_test')) {
    await app.close();
    throw new Error(`Refusing to wipe "${database}": not a _test database`);
  }
  await dataSource.dropDatabase(); // drops the tables, not the database itself
  await dataSource.query('DROP SCHEMA IF EXISTS nest_outbox CASCADE');
  await dataSource.runMigrations();
  await new PermissionsSeeder(dataSource).run();
  await app.init(); // last, since it starts the background jobs
  return app;
}
