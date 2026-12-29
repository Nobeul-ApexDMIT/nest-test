import {
  Injectable,
  Logger,
  type OnApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import {
  OnOutboxMessage,
  OutboxEvents,
  type OutboxHandlerContext,
} from '@nestjs/outbox';
import { StorageDisk } from '@nestjs/storage';
import type { Subscription } from 'rxjs';
import { CACHE_CONTROL } from '../storage/storage.module.js';
import { findRule } from './file-rules.js';
import {
  FILE_REMOVED,
  FILE_UPLOADED,
  FilesRepository,
  type FileJob,
} from './files.repository.js';

/**
 * Does the slow work after the request was answered. A job can run twice, for
 * example after a crash, so each step must be safe to repeat. That is why no
 * "inbox" of handled jobs is kept.
 */
@Injectable()
export class FilesProcessor implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(FilesProcessor.name);
  private subscription?: Subscription;

  constructor(
    private readonly files: FilesRepository,
    private readonly disk: StorageDisk,
    private readonly outboxEvents: OutboxEvents,
  ) {}

  @OnOutboxMessage(FILE_UPLOADED, { consumer: 'files-store', inbox: false })
  async store(
    { id, key }: FileJob,
    { signal }: OutboxHandlerContext,
  ): Promise<void> {
    const upload = await this.files.findUpload(id);
    if (!upload) {
      // Handled before, or replaced or removed. In the last two cases an
      // earlier try may have stored the file just before it was cut off.
      if (!(await this.files.exists(id)))
        await this.disk.delete(key, { signal });
      return;
    }

    const { file, body } = upload;
    const rule = findRule(file.ownerType, file.purpose);
    const prepared = await rule.prepare(body);
    if (!prepared) return this.files.markUnusable(id);

    await this.disk.put(key, prepared, {
      contentType: rule.mimeType,
      cacheControl: CACHE_CONTROL,
      signal,
    });
    if (!(await this.files.markReady(file, rule, prepared.length))) {
      await this.disk.delete(key, { signal });
    }
  }

  @OnOutboxMessage(FILE_REMOVED, { consumer: 'files-delete', inbox: false })
  async delete(
    { key }: FileJob,
    { signal }: OutboxHandlerContext,
  ): Promise<void> {
    await this.disk.delete(key, { signal });
  }

  /** Tells the user when a job is given up on, instead of "processing" forever. */
  onModuleInit(): void {
    this.subscription = this.outboxEvents.events$.subscribe((event) => {
      if (event.type !== 'dead-lettered') return;
      if (event.message.topic !== FILE_UPLOADED) return;
      const { id } = event.message.payload as FileJob;
      this.files.markFailed(id).catch((error: unknown) => {
        this.logger.error(`Could not mark file ${id} as failed`, error);
      });
    });
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }
}
