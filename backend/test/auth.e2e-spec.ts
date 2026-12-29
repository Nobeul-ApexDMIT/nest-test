import { PasswordHasher } from '@nestjs/authentication';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

const credentials = { email: 'jane@example.com', password: 'passw0rd!' };

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    await api()
      .post('/users')
      .send({ name: 'Jane Doe', ...credentials })
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  it('logs in and opens protected routes with the token', async () => {
    const { body } = await api()
      .post('/auth/login')
      .send(credentials)
      .expect(200);
    expect(body.data).toEqual({
      accessToken: expect.any(String),
      expiresIn: 3600,
    });

    const me = await api()
      .get('/auth/me')
      .set('Authorization', `Bearer ${body.data.accessToken}`)
      .expect(200);
    expect(me.body.data.email).toBe(credentials.email);
    expect(me.body.data).not.toHaveProperty('passwordHash');
  });

  it('answers a wrong password and an unknown email identically', async () => {
    const wrong = await api()
      .post('/auth/login')
      .send({ ...credentials, password: 'wr0ngpass' })
      .expect(401);
    const unknown = await api()
      .post('/auth/login')
      .send({ ...credentials, email: 'nobody@example.com' })
      .expect(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it.each([
    ['get', '/auth/me'],
    ['get', '/users'],
    ['get', '/users/1'],
    ['patch', '/users/1'],
    ['delete', '/users/1'],
  ] as const)('refuses %s %s without a valid token', async (method, url) => {
    await api()[method](url).expect(401);
    await api()
      [method](url)
      .set('Authorization', 'Bearer not.a.token')
      .expect(401);
  });
});
