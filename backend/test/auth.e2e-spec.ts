import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createTestApp } from './create-test-app.js';

const credentials = { email: 'jane@example.com', password: 'passw0rd!' };

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    await api()
      .post('/api/v1/users')
      .send({ name: 'Jane Doe', ...credentials })
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  it('logs in and opens protected routes with the token', async () => {
    const { body } = await api()
      .post('/api/v1/auth/login')
      .send(credentials)
      .expect(200);
    expect(body.data).toEqual({
      accessToken: expect.any(String),
      expiresIn: 3600,
    });

    const me = await api()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${body.data.accessToken}`)
      .expect(200);
    expect(me.body.data.email).toBe(credentials.email);
    expect(me.body.data).not.toHaveProperty('passwordHash');
  });

  it('answers a wrong password and an unknown email identically', async () => {
    const wrong = await api()
      .post('/api/v1/auth/login')
      .send({ ...credentials, password: 'wr0ngpass' })
      .expect(401);
    const unknown = await api()
      .post('/api/v1/auth/login')
      .send({ ...credentials, email: 'nobody@example.com' })
      .expect(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it.each([
    ['get', '/api/v1/auth/me'],
    ['get', '/api/v1/users'],
    ['get', '/api/v1/users/1'],
    ['patch', '/api/v1/users/1'],
    ['delete', '/api/v1/users/1'],
  ] as const)('refuses %s %s without a valid token', async (method, url) => {
    await api()[method](url).expect(401);
    await api()
      [method](url)
      .set('Authorization', 'Bearer not.a.token')
      .expect(401);
  });
});
