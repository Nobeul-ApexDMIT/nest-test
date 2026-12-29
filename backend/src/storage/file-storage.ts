import { Logger } from '@nestjs/common';

export interface StoredFile {
  body: Buffer;
  contentType: string;
}

/**
 * Where uploaded files live. Inject this class, never a specific driver, and
 * save only the key in the database: the URL is made when it is needed, so
 * files can move to another storage without touching any rows.
 *
 * Files are public to anyone with the URL. Don't use this for private ones.
 */
export abstract class FileStorage {
  private readonly logger = new Logger(FileStorage.name);

  /** `key` is a path such as avatars/<uuid>.webp. Make it unique: files are cached for a year. */
  abstract put(key: string, file: StoredFile): Promise<void>;
  /** Succeeds when the file is already gone. */
  abstract delete(key: string): Promise<void>;
  abstract url(key: string): string;

  /** For cleaning up: an unused file left behind is no reason to fail a request. */
  async deleteQuietly(key: string): Promise<void> {
    try {
      await this.delete(key);
    } catch (error) {
      this.logger.warn(`Could not delete ${key}: ${String(error)}`);
    }
  }
}

export const CACHE_SECONDS = 365 * 24 * 60 * 60;
