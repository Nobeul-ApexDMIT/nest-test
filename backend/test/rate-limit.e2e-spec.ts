import { TokenService } from '@nestjs/authentication';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createTestApp } from './create-test-app.js';

const password = 'passw0rd!';

describe('Rate limiting (e2e)', () => {
  let app: INestApplication<App>;
  const api = () => request(app.getHttpServer());

  const signUp = async (email: string) => {
    const { body } = await api()
      .post('/api/v1/users')
      .send({ name: 'Jane Doe', email, password })
      .expect(201);
    const { accessToken } = await app
      .get(TokenService)
      .issue(String(body.data.id));
    return `Bearer ${accessToken}`;
  };

  beforeEach(async () => {
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it('blocks the sixth login attempt in a minute', async () => {
    const login = () =>
      api()
        .post('/api/v1/auth/login')
        .send({ email: 'jane@example.com', password });
    for (let i = 0; i < 5; i++) await login().expect(401);

    const blocked = await login().expect(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('blocks the sixth sign-up in a minute', async () => {
    for (let i = 0; i < 5; i++) await signUp(`user${i}@example.com`);
    await api().post('/api/v1/users').send({}).expect(429);
  });

  it('counts signed-in users separately, even from one address', async () => {
    const jane = await signUp('jane@example.com');
    const john = await signUp('john@example.com');
    const me = (token: string) =>
      api().get('/api/v1/auth/me').set('Authorization', token);

    for (let i = 0; i < 100; i++) await me(jane).expect(200);
    await me(jane).expect(429);
    await me(john).expect(200);
  });
});
