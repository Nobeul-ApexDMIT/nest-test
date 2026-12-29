import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ConfigService } from '@nestjs/config';
import type { StorageDisk } from '@nestjs/storage';
import type { Env } from '../config/env.schema.js';
import { createDisk } from './storage.module.js';

/** Our S3 settings, tried on a server that records what S3 would get. */
describe('createDisk with STORAGE_DRIVER=s3', () => {
  const requests: { line: string; headers: Record<string, unknown> }[] = [];
  let server: Server;
  let disk: StorageDisk;

  beforeAll(async () => {
    vi.stubEnv('AWS_ACCESS_KEY_ID', 'test');
    vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'test');
    server = createServer((request, response) => {
      requests.push({
        line: `${request.method} ${request.url?.split('?')[0]}`,
        headers: request.headers,
      });
      request.resume().on('end', () => {
        const status = request.method === 'DELETE' ? 204 : 200;
        response.writeHead(status, { ETag: '"1"' }).end();
      });
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    disk = createDisk(
      new ConfigService<Env, true>({
        STORAGE_DRIVER: 's3',
        S3_BUCKET: 'pictures',
        S3_REGION: 'us-east-1',
        S3_PUBLIC_URL: 'https://cdn.example.com',
        S3_ENDPOINT: `http://127.0.0.1:${port}`,
      }),
    );
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  });

  it('uses the bucket, and links to its public address', async () => {
    await disk.put('user/avatar/a.webp', Buffer.from('picture'), {
      contentType: 'image/webp',
    });
    await disk.delete('user/avatar/a.webp');

    expect(requests.map(({ line }) => line)).toEqual([
      'PUT /pictures/user/avatar/a.webp',
      'DELETE /pictures/user/avatar/a.webp',
    ]);
    expect(requests[0].headers['content-type']).toBe('image/webp');
    expect(disk.url('user/avatar/a.webp')).toBe(
      'https://cdn.example.com/user/avatar/a.webp',
    );
  });
});
