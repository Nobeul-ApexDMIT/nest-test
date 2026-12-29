import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { S3FileStorage } from './s3-file-storage.js';

/** The real AWS client, talking to a server that records what S3 would get. */
describe('S3FileStorage', () => {
  const requests: {
    line: string;
    headers: Record<string, unknown>;
    body: string;
  }[] = [];
  let server: Server;
  let storage: S3FileStorage;

  beforeAll(async () => {
    vi.stubEnv('AWS_ACCESS_KEY_ID', 'test');
    vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'test');
    server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        requests.push({
          line: `${request.method} ${request.url?.split('?')[0]}`,
          headers: request.headers,
          body: Buffer.concat(chunks).toString(),
        });
        response.writeHead(request.method === 'DELETE' ? 204 : 200).end();
      });
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    storage = new S3FileStorage({
      bucket: 'pictures',
      region: 'us-east-1',
      publicUrl: 'https://cdn.example.com',
      endpoint: `http://127.0.0.1:${port}`,
    });
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  });

  it('uploads and deletes in the bucket, and builds public URLs', async () => {
    await storage.put('avatars/a.webp', {
      body: Buffer.from('picture'),
      contentType: 'image/webp',
    });
    await storage.delete('avatars/a.webp');

    expect(requests.map(({ line }) => line)).toEqual([
      'PUT /pictures/avatars/a.webp',
      'DELETE /pictures/avatars/a.webp',
    ]);
    expect(requests[0].headers['content-type']).toBe('image/webp');
    expect(requests[0].headers['cache-control']).toContain('immutable');
    expect(requests[0].body).toContain('picture');
    expect(storage.url('avatars/a.webp')).toBe(
      'https://cdn.example.com/avatars/a.webp',
    );
  });
});
