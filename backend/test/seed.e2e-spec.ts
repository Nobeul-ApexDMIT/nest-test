import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import {
  SEED_PASSWORD,
  UsersSeeder,
} from './../src/database/seeds/users.seeder.js';
import { UsersService } from './../src/users/users.service.js';
import { createTestApp } from './create-test-app.js';

describe('Seeders (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('adds users who can log in, and nothing on a second run', async () => {
    const seeder = new UsersSeeder(app.get(UsersService));
    expect(await seeder.run()).toBe(25);
    expect(await seeder.run()).toBe(0);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'jane.doe@example.com', password: SEED_PASSWORD })
      .expect(200);
  });
});
