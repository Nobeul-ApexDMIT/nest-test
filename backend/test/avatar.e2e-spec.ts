import { existsSync } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { TokenService } from '@nestjs/authentication';
import { OutboxDeadLetters, OutboxRelay } from '@nestjs/outbox';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { StorageDisk } from '@nestjs/storage';
import sharp from 'sharp';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { USER_AVATAR } from './../src/files/file-rules.js';
import { File } from './../src/files/file.entity.js';
import { FileUpload } from './../src/files/file-upload.entity.js';
import { UsersRepository } from './../src/users/users.repository.js';
import { createTestApp } from './create-test-app.js';

const AVATAR = '/api/v1/users/me/avatar';
const folder = process.env.STORAGE_LOCAL_DIR!;

const picture = (format: 'jpeg' | 'png' | 'webp' | 'avif' | 'tiff' | 'gif') =>
  sharp({ create: { width: 900, height: 600, channels: 3, background: 'red' } })
    .withExif({ IFD0: { Copyright: 'hidden-data' } })
    .toFormat(format)
    .toBuffer();

describe('Profile pictures (e2e)', () => {
  let app: NestExpressApplication;
  let as: ReturnType<typeof request.agent>;
  let id: number;

  const stored = async () => {
    const path = join(folder, 'user', 'avatar');
    return existsSync(path) ? readdir(path) : [];
  };
  const rows = () =>
    app.get(DataSource).manager.find(File, { order: { id: 'ASC' } });
  const upload = (body: Buffer, filename = 'me.jpg') =>
    as.put(AVATAR).attach('file', body, filename);
  const me = async () =>
    (await as.get('/api/v1/auth/me').expect(200)).body.data;
  const jobsDone = () =>
    vi.waitFor(
      async () =>
        expect(await app.get(OutboxRelay).stats()).toMatchObject({
          pending: 0,
          inFlight: 0,
        }),
      { timeout: 10_000, interval: 20 },
    );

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
    vi.restoreAllMocks();
    await app.close();
    await rm(folder, { recursive: true, force: true });
  });

  it('stores a cleaned-up square picture anyone can view', async () => {
    const original = await picture('jpeg');
    expect(original.includes('hidden-data')).toBe(true);
    await upload(original, 'আমি é.jpg').expect(202);
    await jobsDone();

    const { avatarUrl, avatarStatus } = await me();
    expect(avatarStatus).toBe('ready');
    const url = new URL(avatarUrl);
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

    const [file] = await rows();
    expect(file).toMatchObject({
      ownerType: 'user',
      ownerId: id,
      purpose: 'avatar',
      originalName: 'আমি é.jpg',
      mimeType: 'image/webp',
      size: (served.body as Buffer).length,
      status: 'ready',
    });
    expect(avatarUrl).toContain(file.key);
    expect(await app.get(DataSource).manager.count(FileUpload)).toBe(0);
  });

  it('answers without waiting for storage, and shows the old picture meanwhile', async () => {
    await upload(await picture('png')).expect(202);
    await jobsDone();
    const { avatarUrl: oldUrl } = await me();

    const disk = app.get(StorageDisk);
    const put = disk.put.bind(disk);
    let finishStoring!: () => void;
    const slow = new Promise<void>((done) => (finishStoring = done));
    const spy = vi.spyOn(disk, 'put').mockImplementation(async (...args) => {
      await slow;
      return put(...args);
    });

    const { body } = await upload(await picture('png')).expect(202);
    expect(body.data).toMatchObject({
      avatarUrl: oldUrl,
      avatarStatus: 'processing',
    });
    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    // Storage is still busy, and other requests carry on.
    expect((await me()).avatarStatus).toBe('processing');

    finishStoring();
    await jobsDone();
    const after = await me();
    expect(after.avatarStatus).toBe('ready');
    expect(after.avatarUrl).not.toBe(oldUrl);
    expect(await stored()).toHaveLength(1);
  });

  it('removes the old file on replace, removal and account deletion', async () => {
    await upload(await picture('png')).expect(202);
    await jobsDone();
    await upload(await picture('webp')).expect(202);
    await jobsDone();
    expect(await stored()).toHaveLength(1);

    const removed = await as.delete(AVATAR).expect(200);
    expect(removed.body.data).toMatchObject({
      avatarUrl: null,
      avatarStatus: null,
    });
    await jobsDone();
    expect(await stored()).toHaveLength(0);

    await upload(await picture('png')).expect(202);
    await jobsDone();
    await as.delete(`/api/v1/users/${id}`).expect(204);
    await jobsDone();
    expect(await stored()).toHaveLength(0);
    expect(await rows()).toHaveLength(0);
  });

  it('leaves one file after simultaneous uploads', async () => {
    const image = await picture('png');
    await Promise.all([1, 2, 3, 4].map(() => upload(image).expect(202)));
    await jobsDone();
    expect(await rows()).toHaveLength(1);
    expect(await stored()).toHaveLength(1);
  });

  it('stores nothing for an account deleted while its picture is processed', async () => {
    const disk = app.get(StorageDisk);
    const put = disk.put.bind(disk);
    vi.spyOn(disk, 'put').mockImplementation(async (...args) => {
      await app.get(UsersRepository).delete(id);
      return put(...args);
    });
    await upload(await picture('png')).expect(202);
    await jobsDone();
    expect(await rows()).toHaveLength(0);
    expect(await stored()).toHaveLength(0);
  });

  it('tries again when storage fails for a moment', async () => {
    const spy = vi
      .spyOn(app.get(StorageDisk), 'put')
      .mockRejectedValueOnce(new Error('storage down'));
    await upload(await picture('png')).expect(202);
    await jobsDone();
    expect(spy).toHaveBeenCalledTimes(2);
    expect((await me()).avatarStatus).toBe('ready');
  });

  it('says so when it gives up, and can still be run again', async () => {
    const relay = app.get(OutboxRelay);
    await relay.stop(); // this test runs the jobs itself, to skip the waits
    relay['stopping'] = false;
    const spy = vi
      .spyOn(app.get(StorageDisk), 'put')
      .mockRejectedValue(new Error('storage down'));
    await upload(await picture('png')).expect(202);
    const start = Date.now();
    const clock = vi.spyOn(Date, 'now');
    for (let i = 0; i < 20; i++) {
      clock.mockReturnValue(start + i * 600_000);
      await relay.runOnce();
    }
    clock.mockRestore();
    await vi.waitFor(async () =>
      expect((await me()).avatarStatus).toBe('failed'),
    );

    spy.mockRestore();
    await app.get(OutboxDeadLetters).requeue({ all: true });
    await relay.runOnce();
    expect((await me()).avatarStatus).toBe('ready');
  });

  it('marks a picture that turns out to be damaged as failed', async () => {
    const whole = await picture('png');
    await upload(whole.subarray(0, whole.length - 200)).expect(202);
    await jobsDone();
    expect(await me()).toMatchObject({
      avatarUrl: null,
      avatarStatus: 'failed',
    });
    expect(await app.get(OutboxDeadLetters).list({})).toHaveLength(0);
  });

  it('keeps every file when its rule allows several', async () => {
    vi.spyOn(USER_AVATAR, 'single', 'get').mockReturnValue(false);
    const image = await picture('png');
    await upload(image).expect(202);
    await upload(image).expect(202);
    await jobsDone();
    expect((await rows()).map(({ status }) => status)).toEqual([
      'ready',
      'ready',
    ]);
    expect(await stored()).toHaveLength(2);
  });

  it.each(['jpeg', 'png', 'webp'] as const)('accepts %s', async (format) => {
    await upload(await picture(format)).expect(202);
    await jobsDone();
    expect((await me()).avatarStatus).toBe('ready');
  });

  it('rejects anything that is not an allowed picture', async () => {
    await upload(Buffer.from('<script>alert(1)</script>')).expect(400);
    await upload(
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    ).expect(400);
    const gif = await upload(await picture('gif'), 'me.png').expect(400);
    expect(gif.body.message).toContain('types: JPEG, PNG, WebP');
    await upload(await picture('avif')).expect(400);
    await upload(await picture('tiff')).expect(400);
    await upload(Buffer.from('%PDF-1.7'), 'me.jpg').expect(400);
    await upload(Buffer.alloc(5 * 1024 * 1024 + 1)).expect(413);
    await as.put(AVATAR).expect(400);
    await as
      .put(AVATAR)
      .attach('other', await picture('png'), 'me.png')
      .expect(400);
    expect(await rows()).toHaveLength(0);
  });

  it('needs a signed-in user', async () => {
    await request(app.getHttpServer()).put(AVATAR).expect(401);
    await request(app.getHttpServer()).delete(AVATAR).expect(401);
  });
});
