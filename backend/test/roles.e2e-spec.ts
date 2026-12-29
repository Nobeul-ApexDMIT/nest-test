import { TokenService } from '@nestjs/authentication';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import {
  PERMISSIONS,
  PermissionsSeeder,
} from './../src/database/seeds/permissions.seeder.js';
import type { PermissionName } from './../src/roles/permissions.js';
import { RolesRepository } from './../src/roles/roles.repository.js';
import { UsersRepository } from './../src/users/users.repository.js';
import { createTestApp } from './create-test-app.js';

describe('Roles and permissions (e2e)', () => {
  let app: INestApplication<App>;
  let adminRoleId: number;
  let count: number;

  /** A user with a new role of these permissions; 'admin'; or no role. */
  const userWith = async (access: PermissionName[] | 'admin' | null) => {
    count += 1;
    const users = app.get(UsersRepository);
    const user = await users.create({
      name: 'Test User',
      email: `user${count}@example.com`,
      passwordHash: 'unused',
    });
    let roleId = access === 'admin' ? adminRoleId : null;
    if (Array.isArray(access)) {
      const roles = app.get(RolesRepository);
      const role = await roles.create({
        name: `role-${count}`,
        permissions: await roles.findPermissions(access),
      });
      roleId = role.id;
    }
    await users.update(user.id, { roleId });
    const { accessToken } = await app.get(TokenService).issue(String(user.id));
    return {
      id: user.id,
      roleId,
      as: request
        .agent(app.getHttpServer())
        .set('Authorization', `Bearer ${accessToken}`),
    };
  };

  beforeEach(async () => {
    count = 0;
    app = await createTestApp();
    adminRoleId = (await app.get(RolesRepository).findByName('admin'))!.id;
  });

  afterEach(async () => {
    await app.close();
  });

  it('applies a role change at once, without a new login', async () => {
    const admin = await userWith('admin');
    const user = await userWith(null);
    await user.as.get('/api/v1/users').expect(403);

    const { body: role } = await admin.as
      .post('/api/v1/roles')
      .send({ name: 'Viewer', permissions: ['users.read', 'users.read'] })
      .expect(201);
    expect(role.data).toMatchObject({
      name: 'viewer',
      permissions: ['users.read'],
    });
    const { body: assigned } = await admin.as
      .put(`/api/v1/users/${user.id}/role`)
      .send({ roleId: role.data.id })
      .expect(200);
    expect(assigned.data.role).toEqual({ id: role.data.id, name: 'viewer' });

    await user.as.get('/api/v1/users').expect(200);
    const { body: me } = await user.as.get('/api/v1/auth/me').expect(200);
    expect(me.data.permissions).toEqual(['users.read']);

    await admin.as
      .patch(`/api/v1/roles/${role.data.id}`)
      .send({ permissions: [] })
      .expect(200);
    await user.as.get('/api/v1/users').expect(403);
  });

  it('syncs a changed permission list to the admin role only', async () => {
    const admin = await userWith('admin');
    const other = await userWith(['users.read', 'users.update']);
    const seeder = new PermissionsSeeder(app.get(DataSource));
    const permissionsOf = async (user: typeof admin) => {
      const { body } = await user.as.get('/api/v1/auth/me').expect(200);
      return body.data.permissions as string[];
    };
    expect(await permissionsOf(admin)).toEqual(
      PERMISSIONS.map(({ name }) => name).sort(),
    );

    // One added, one removed, one with a new description.
    const list = [
      ...PERMISSIONS.filter(({ name }) => name !== 'users.update').map(
        ({ module, name }) => ({ module, name, description: `New: ${name}` }),
      ),
      {
        module: 'products',
        name: 'products.create',
        description: 'Create products',
      },
    ];
    expect(await seeder.run(list)).toEqual({
      added: ['products.create'],
      removed: ['users.update'],
      total: 6,
    });
    expect(await permissionsOf(admin)).toEqual(
      list.map(({ name }) => name).sort(),
    );
    expect(await permissionsOf(other)).toEqual(['users.read']);
    const { body } = await admin.as
      .get('/api/v1/roles/permissions')
      .expect(200);
    const groups = body.data as { module: string; permissions: object[] }[];
    expect(groups.map(({ module }) => module)).toEqual([
      'users',
      'roles',
      'products',
    ]);
    expect(groups[0].permissions).toEqual([
      {
        id: expect.any(Number),
        name: 'users.read',
        description: 'New: users.read',
      },
      {
        id: expect.any(Number),
        name: 'users.delete',
        description: 'New: users.delete',
      },
    ]);

    expect(await seeder.run(list)).toMatchObject({ added: [], removed: [] });
  });

  it('refuses every guarded route without its permission', async () => {
    const { as } = await userWith([]);
    const other = await userWith(null);
    await as.get('/api/v1/users').expect(403);
    await as.get(`/api/v1/users/${other.id}`).expect(403);
    await as
      .patch(`/api/v1/users/${other.id}`)
      .send({ name: 'X Y' })
      .expect(403);
    await as.delete(`/api/v1/users/${other.id}`).expect(403);
    await as
      .put(`/api/v1/users/${other.id}/role`)
      .send({ roleId: null })
      .expect(403);
    await as.get('/api/v1/roles').expect(403);
    await as.get('/api/v1/roles/permissions').expect(403);
    await as.get(`/api/v1/roles/${adminRoleId}`).expect(403);
    await as
      .post('/api/v1/roles')
      .send({ name: 'new', permissions: [] })
      .expect(403);
    await as
      .patch(`/api/v1/roles/${adminRoleId}`)
      .send({ name: 'new' })
      .expect(403);
    await as.delete(`/api/v1/roles/${adminRoleId}`).expect(403);
  });

  it('lets a permission act on other users', async () => {
    const support = await userWith(['users.read', 'users.update']);
    const other = await userWith(null);
    await support.as.get(`/api/v1/users/${other.id}`).expect(200);
    await support.as
      .patch(`/api/v1/users/${other.id}`)
      .send({ name: 'Fixed Name' })
      .expect(200);
    await support.as.delete(`/api/v1/users/${other.id}`).expect(403);
  });

  it('stops users from gaining or touching more access than they have', async () => {
    const manager = await userWith([
      'users.update',
      'users.delete',
      'roles.read',
      'roles.manage',
      'roles.assign',
    ]);
    const admin = await userWith('admin');
    const reader = await userWith(['users.read']);
    const other = await userWith(null);
    const { as } = manager;

    // Granting what they lack, to a new role, to their own, or to a user.
    await as
      .post('/api/v1/roles')
      .send({ name: 'x1', permissions: ['users.read'] })
      .expect(403);
    await as
      .patch(`/api/v1/roles/${manager.roleId}`)
      .send({ permissions: ['users.read'] })
      .expect(403);
    await as
      .put(`/api/v1/users/${other.id}/role`)
      .send({ roleId: adminRoleId })
      .expect(403);
    await as
      .put(`/api/v1/users/${other.id}/role`)
      .send({ roleId: reader.roleId })
      .expect(403);
    await as
      .put(`/api/v1/users/${manager.id}/role`)
      .send({ roleId: null })
      .expect(403);

    // Acting on someone, or on a role, with more access.
    await as
      .patch(`/api/v1/users/${admin.id}`)
      .send({ email: 'mine@example.com' })
      .expect(403);
    await as.delete(`/api/v1/users/${admin.id}`).expect(403);
    await as
      .put(`/api/v1/users/${admin.id}/role`)
      .send({ roleId: null })
      .expect(403);
    await as
      .patch(`/api/v1/roles/${reader.roleId}`)
      .send({ permissions: [] })
      .expect(403);
    await as.delete(`/api/v1/roles/${reader.roleId}`).expect(403);

    // Within their own access, it works.
    await as
      .put(`/api/v1/users/${other.id}/role`)
      .send({ roleId: manager.roleId })
      .expect(200);
  });

  it('protects the built-in role, roles in use and unique names', async () => {
    const { as, id } = await userWith('admin');
    const { roleId, id: userId } = await userWith([]);
    await as
      .patch(`/api/v1/roles/${adminRoleId}`)
      .send({ name: 'boss' })
      .expect(403);
    await as.delete(`/api/v1/roles/${adminRoleId}`).expect(403);
    await as.put(`/api/v1/users/${id}/role`).send({ roleId: null }).expect(403);
    await as
      .post('/api/v1/roles')
      .send({ name: 'admin', permissions: [] })
      .expect(409);

    await as.delete(`/api/v1/roles/${roleId}`).expect(409);
    await as
      .put(`/api/v1/users/${userId}/role`)
      .send({ roleId: null })
      .expect(200);
    await as.delete(`/api/v1/roles/${roleId}`).expect(204);
    await as.get(`/api/v1/roles/${roleId}`).expect(404);
  });

  it('validates input', async () => {
    const { as } = await userWith('admin');
    const other = await userWith(null);
    await as
      .post('/api/v1/roles')
      .send({ name: 'x1', permissions: ['nope'] })
      .expect(400);
    await as
      .post('/api/v1/roles')
      .send({ name: 'x1', permissions: [], isSystem: true })
      .expect(400);
    await as.put(`/api/v1/users/${other.id}/role`).send({}).expect(400);
    await as
      .put(`/api/v1/users/${other.id}/role`)
      .send({ roleId: 999 })
      .expect(404);
  });
});
