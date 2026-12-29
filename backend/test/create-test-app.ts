import { PasswordHasher } from '@nestjs/authentication';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PermissionsSeeder } from './../src/database/seeds/permissions.seeder.js';

/** The real app on an empty, freshly migrated test database. */
export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 })) // cheap hashes keep tests fast
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();

  const dataSource = app.get(DataSource);
  const database = String(
    dataSource.options.database ?? dataSource.driver.database,
  );
  if (!database.endsWith('_test')) {
    await app.close();
    throw new Error(`Refusing to wipe "${database}": not a _test database`);
  }
  await dataSource.dropDatabase(); // drops the tables, not the database itself
  await dataSource.runMigrations();
  await new PermissionsSeeder(dataSource).run();
  return app;
}
