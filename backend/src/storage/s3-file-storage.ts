import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { CACHE_SECONDS, FileStorage, type StoredFile } from './file-storage.js';

export interface S3Options {
  bucket: string;
  region: string;
  /** Where the bucket's files can be read: its own address, or a CDN's. */
  publicUrl: string;
  /** For S3-compatible services; AWS needs none. */
  endpoint?: string;
}

/**
 * Files in an S3 bucket. Credentials come from AWS's usual places: the
 * AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY variables, or the server's role.
 */
export class S3FileStorage extends FileStorage {
  private readonly client: S3Client;

  constructor(private readonly options: S3Options) {
    super();
    this.client = new S3Client({
      region: options.region,
      endpoint: options.endpoint,
      forcePathStyle: options.endpoint !== undefined,
    });
  }

  async put(key: string, { body, contentType }: StoredFile): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: `public, max-age=${CACHE_SECONDS}, immutable`,
      }),
    );
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.options.bucket, Key: key }),
    );
  }

  url(key: string): string {
    return `${this.options.publicUrl}/${key}`;
  }
}
