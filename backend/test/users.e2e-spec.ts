import { TokenService } from '@nestjs/authentication';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { RolesRepository } from './../src/roles/roles.repository.js';
import { UsersRepository } from './../src/users/users.repository.js';
import { createTestApp } from './create-test-app.js';

const jane = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  password: 'passw0rd!',
};

describe('Users (e2e)', () => {
  let app: INestApplication<App>;
  const api = () => request(app.getHttpServer());

  /** Signs a user up and returns their id and a client that sends their token. */
  const signUp = async (email = jane.email) => {
    const { body } = await api()
      .post('/api/v1/users')
      .send({ ...jane, email })
      .expect(201);
    const { accessToken } = await app
      .get(TokenService)
      .issue(String(body.data.id));
    return {
      id: body.data.id as number,
      as: request
        .agent(app.getHttpServer())
        .set('Authorization', `Bearer ${accessToken}`),
    };
  };

  const makeAdmin = async (id: number) => {
    const role = await app.get(RolesRepository).findByName('admin');
    await app.get(UsersRepository).update(id, { roleId: role!.id });
  };

  beforeEach(async () => {
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it('creates, reads, updates and deletes a user', async () => {
    const { body: createdBody } = await api()
      .post('/api/v1/users')
      .send({ ...jane, email: ' Jane@Example.com ' })
      .expect(201);
    expect(createdBody.statusCode).toBe(201);
    const created = createdBody.data;
    expect(created).toEqual({
      id: expect.any(Number),
      name: jane.name,
      email: jane.email,
      role: null,
      avatarUrl: null,
      avatarStatus: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });

    const { accessToken } = await app
      .get(TokenService)
      .issue(String(created.id));
    const as = request
      .agent(app.getHttpServer())
      .set('Authorization', `Bearer ${accessToken}`);

    const url = `/api/v1/users/${created.id}`;
    await as.get(url).expect(200, { statusCode: 200, data: created });

    const { body: updated } = await as
      .patch(url)
      .send({ name: 'Jane Smith' })
      .expect(200);
    expect(updated.data).toMatchObject({
      name: 'Jane Smith',
      email: jane.email,
    });

    await as.delete(url).expect(204, '');
    // The account is gone, so its token no longer works.
    await as.get(url).expect(401);

    const { id, as: admin } = await signUp('other@example.com');
    await makeAdmin(id);
    await admin.get(url).expect(404);
  });

  it('pages through users', async () => {
    const { id, as } = await signUp('jane1@example.com');
    await makeAdmin(id);
    await signUp('jane2@example.com');
    await signUp('jane3@example.com');
    const { body: first } = await as.get('/api/v1/users?limit=2').expect(200);
    expect(first.data.items).toHaveLength(2);
    const { body: last } = await as
      .get(`/api/v1/users?limit=2&cursor=${first.data.nextCursor}`)
      .expect(200);
    expect(last.data.items).toHaveLength(1);
    expect(last.data.nextCursor).toBeNull();
  });

  it('rejects a duplicate email on create and update', async () => {
    await api().post('/api/v1/users').send(jane).expect(201);
    await api()
      .post('/api/v1/users')
      .send({ ...jane, email: 'JANE@example.com' })
      .expect(409);

    const { id, as } = await signUp('other@example.com');
    await as
      .patch(`/api/v1/users/${id}`)
      .send({ email: jane.email })
      .expect(409);
  });

  it.each([
    ['a missing body', undefined],
    ['a short name', { ...jane, name: ' J ' }],
    ['a null character', { ...jane, name: 'Jane\u0000Doe' }],
    ['an invalid email', { ...jane, email: 'nope' }],
    ['a short password', { ...jane, password: 'abc123' }],
    ['a password without a number', { ...jane, password: 'password' }],
    ['an unknown field', { ...jane, role: 'admin' }],
  ])('rejects %s', async (_, body) => {
    await api().post('/api/v1/users').send(body).expect(400);
  });

  it.each([{}, { name: null }, { password: 'n3wpassword' }])(
    'rejects the update %j',
    async (body) => {
      const { id, as } = await signUp();
      await as.patch(`/api/v1/users/${id}`).send(body).expect(400);
    },
  );

  it('rejects invalid ids and paging values', async () => {
    const { id, as } = await signUp();
    await makeAdmin(id);
    await as.get('/api/v1/users/abc').expect(400);
    await as.get('/api/v1/users/0').expect(400);
    await as.get('/api/v1/users/2147483648').expect(400);
    await as.get('/api/v1/users?cursor=2147483648').expect(400);
    await as.get('/api/v1/users?limit=101').expect(400);
  });

  it("forbids changing someone else's account", async () => {
    const { id } = await signUp();
    const { as: other } = await signUp('other@example.com');
    await other
      .patch(`/api/v1/users/${id}`)
      .send({ name: 'Hacked' })
      .expect(403);
    await other.delete(`/api/v1/users/${id}`).expect(403);
  });

  it('has a migration for every entity change', async () => {
    const pending = await app
      .get(DataSource)
      .driver.createSchemaBuilder()
      .log();
    expect(pending.upQueries.map(({ query }) => query)).toEqual([]);
  });
});
