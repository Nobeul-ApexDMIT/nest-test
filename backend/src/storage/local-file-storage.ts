import type { NestExpressApplication } from '@nestjs/platform-express';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { CACHE_SECONDS, FileStorage, type StoredFile } from './file-storage.js';

const URL_PREFIX = '/uploads';

/** Files in a folder of this server, served by the app itself. */
export class LocalFileStorage extends FileStorage {
  private readonly root: string;

  constructor(
    directory: string,
    private readonly appUrl: string,
  ) {
    super();
    this.root = resolve(directory);
  }

  async put(key: string, { body }: StoredFile): Promise<void> {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
  }

  async delete(key: string): Promise<void> {
    await rm(this.path(key), { force: true });
  }

  url(key: string): string {
    return `${this.appUrl}${URL_PREFIX}/${key}`;
  }

  /** Makes the folder available under /uploads. */
  serve(app: NestExpressApplication): void {
    app.useStaticAssets(this.root, {
      prefix: URL_PREFIX,
      index: false,
      immutable: true,
      maxAge: CACHE_SECONDS * 1000,
      setHeaders: (response) =>
        response.setHeader('X-Content-Type-Options', 'nosniff'),
    });
  }

  private path(key: string): string {
    const path = resolve(this.root, key);
    if (!path.startsWith(this.root + sep)) {
      throw new Error(`Key is outside the storage folder: ${key}`);
    }
    return path;
  }
}
