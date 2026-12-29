import { existsSync } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { TokenService } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import sharp from 'sharp';
import request from 'supertest';
import { UsersRepository } from './../src/users/users.repository.js';
import { createTestApp } from './create-test-app.js';

const AVATAR = '/api/v1/users/me/avatar';
const folder = process.env.STORAGE_LOCAL_DIR!;

const picture = (format: 'jpeg' | 'png' | 'webp' | 'gif') =>
  sharp({ create: { width: 900, height: 600, channels: 3, background: 'red' } })
    .withExif({ IFD0: { Copyright: 'hidden-data' } })
    .toFormat(format)
    .toBuffer();

describe('Profile pictures (e2e)', () => {
  let app: NestExpressApplication;
  let as: ReturnType<typeof request.agent>;
  let id: number;

  const files = async () =>
    existsSync(folder) ? readdir(join(folder, 'avatars')) : [];
  const upload = (body: Buffer, filename = 'me.jpg') =>
    as.put(AVATAR).attach('file', body, filename);

  beforeEach(async () => {
    await rm(folder, { recursive: true, force: true });
    app = await createTestApp();
    const user = await app.get(UsersRepository).create({
      name: 'Jane Doe',
      email: 'jane@example.com',
      passwordHash: 'unused',
    });
    id = user.id;
    const { accessToken } = await app.get(TokenService).issue(String(id));
    as = request
      .agent(app.getHttpServer())
      .set('Authorization', `Bearer ${accessToken}`);
  });

  afterEach(async () => {
    await app.close();
    await rm(folder, { recursive: true, force: true });
  });

  it('stores a cleaned-up square picture anyone can view', async () => {
    const original = await picture('jpeg');
    expect(original.includes('hidden-data')).toBe(true);
    const { body } = await upload(original).expect(200);
    const url = new URL(body.data.avatarUrl);
    expect(url.origin).toBe('http://localhost:3000');

    const served = await request(app.getHttpServer())
      .get(url.pathname)
      .buffer(true)
      .expect(200)
      .expect('Content-Type', 'image/webp')
      .expect('X-Content-Type-Options', 'nosniff');
    expect(await sharp(served.body).metadata()).toMatchObject({
      format: 'webp',
      width: 512,
      height: 512,
    });
    expect((served.body as Buffer).includes('hidden-data')).toBe(false);

    const me = await as.get('/api/v1/auth/me').expect(200);
    expect(me.body.data.avatarUrl).toBe(url.href);
  });

  it('removes the old file on replace, removal and account deletion', async () => {
    const first = await upload(await picture('png')).expect(200);
    const second = await upload(await picture('webp')).expect(200);
    expect(second.body.data.avatarUrl).not.toBe(first.body.data.avatarUrl);
    expect(await files()).toHaveLength(1);

    const removed = await as.delete(AVATAR).expect(200);
    expect(removed.body.data.avatarUrl).toBeNull();
    expect(await files()).toHaveLength(0);

    await upload(await picture('png')).expect(200);
    await as.delete(`/api/v1/users/${id}`).expect(204);
    expect(await files()).toHaveLength(0);
  });

  it('leaves one file after simultaneous uploads', async () => {
    const image = await picture('png');
    await Promise.all([1, 2, 3, 4].map(() => upload(image).expect(200)));
    expect(await files()).toHaveLength(1);
  });

  it('rejects anything that is not an allowed picture', async () => {
    await upload(Buffer.from('<script>alert(1)</script>')).expect(400);
    await upload(
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    ).expect(400);
    await upload(await picture('gif')).expect(400);
    await upload(Buffer.alloc(5 * 1024 * 1024 + 1)).expect(413);
    await as.put(AVATAR).expect(400);
    await as
      .put(AVATAR)
      .attach('other', await picture('png'), 'me.png')
      .expect(400);
    expect(await files()).toHaveLength(0);
  });

  it('needs a signed-in user', async () => {
    await request(app.getHttpServer()).put(AVATAR).expect(401);
    await request(app.getHttpServer()).delete(AVATAR).expect(401);
  });
});
