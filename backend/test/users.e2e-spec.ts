import { PasswordHasher } from '@nestjs/authentication';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

const jane = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  password: 'passw0rd!',
};

describe('Users (e2e)', () => {
  let app: INestApplication<App>;
  const api = () => request(app.getHttpServer());

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('creates, reads, updates and deletes a user', async () => {
    const { body: createdBody } = await api()
      .post('/users')
      .send({ ...jane, email: ' Jane@Example.com ' })
      .expect(201);
    expect(createdBody.statusCode).toBe(201);
    const created = createdBody.data;
    expect(created).toEqual({
      id: expect.any(Number),
      name: jane.name,
      email: jane.email,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });

    const url = `/users/${created.id}`;
    await api().get(url).expect(200, { statusCode: 200, data: created });

    const { body: updated } = await api()
      .patch(url)
      .send({ name: 'Jane Smith' })
      .expect(200);
    expect(updated.data).toMatchObject({
      name: 'Jane Smith',
      email: jane.email,
    });

    await api().delete(url).expect(204, '');
    await api().get(url).expect(404);
    await api().patch(url).send({ name: 'Ghost' }).expect(404);
    await api().delete(url).expect(404);
  });

  it('pages through users', async () => {
    for (const n of [1, 2, 3]) {
      await api()
        .post('/users')
        .send({ ...jane, email: `jane${n}@example.com` })
        .expect(201);
    }
    const { body: first } = await api().get('/users?limit=2').expect(200);
    expect(first.data.items).toHaveLength(2);
    const { body: last } = await api()
      .get(`/users?limit=2&cursor=${first.data.nextCursor}`)
      .expect(200);
    expect(last.data.items).toHaveLength(1);
    expect(last.data.nextCursor).toBeNull();
  });

  it('rejects a duplicate email on create and update', async () => {
    await api().post('/users').send(jane).expect(201);
    await api()
      .post('/users')
      .send({ ...jane, email: 'JANE@example.com' })
      .expect(409);

    const { body: other } = await api()
      .post('/users')
      .send({ ...jane, email: 'other@example.com' })
      .expect(201);
    await api()
      .patch(`/users/${other.data.id}`)
      .send({ email: jane.email })
      .expect(409);
  });

  it.each([
    ['a missing body', undefined],
    ['a short name', { ...jane, name: ' J ' }],
    ['an invalid email', { ...jane, email: 'nope' }],
    ['a short password', { ...jane, password: 'abc123' }],
    ['a password without a number', { ...jane, password: 'password' }],
    ['an unknown field', { ...jane, role: 'admin' }],
  ])('rejects %s', async (_, body) => {
    await api().post('/users').send(body).expect(400);
  });

  it.each([{}, { name: null }, { password: 'n3wpassword' }])(
    'rejects the update %j',
    async (body) => {
      await api().patch('/users/1').send(body).expect(400);
    },
  );

  it('rejects invalid ids and paging values', async () => {
    await api().get('/users/abc').expect(400);
    await api().get('/users/0').expect(400);
    await api().get('/users?limit=101').expect(400);
  });

  it('has a migration for every entity change', async () => {
    const pending = await app
      .get(DataSource)
      .driver.createSchemaBuilder()
      .log();
    expect(pending.upQueries.map(({ query }) => query)).toEqual([]);
  });
});
