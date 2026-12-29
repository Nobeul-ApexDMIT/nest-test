import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Outbox } from '@nestjs/outbox';
import {
  DataSource,
  EntityManager,
  type FindOptionsWhere,
  In,
  Not,
} from 'typeorm';
import type { FileRule } from './file-rules.js';
import { FileUpload } from './file-upload.entity.js';
import { File } from './file.entity.js';

export interface Upload {
  buffer: Buffer;
  originalname: string;
}

/** Jobs that FilesProcessor handles. */
export const FILE_UPLOADED = 'file.uploaded';
export const FILE_REMOVED = 'file.removed';
export interface FileJob {
  id: number;
  key: string;
}

/**
 * The files table. Methods that take a manager belong in the owner's own
 * transaction, with the owner's row locked, so a file can't be added to
 * something that is being deleted.
 */
@Injectable()
export class FilesRepository {
  constructor(
    private readonly dataSource: DataSource,
    private readonly outbox: Outbox<EntityManager>,
  ) {}

  /** Saves the upload and the job that will store it: both, or neither. */
  async add(
    manager: EntityManager,
    { ownerType, purpose, single, extension }: FileRule,
    ownerId: number,
    { buffer, originalname }: Upload,
  ): Promise<void> {
    const slot = { ownerType, ownerId, purpose };
    await lockOwner(manager, slot);
    if (single) {
      // The current file stays until the new one is ready.
      await this.delete(manager, { ...slot, status: Not('ready') });
    }
    const { id, key } = await manager.save(
      manager.create(File, {
        ...slot,
        key: `${ownerType}/${purpose}/${randomUUID()}.${extension}`,
        originalName: cleanName(originalname),
        status: 'processing',
      }),
    );
    await manager.insert(FileUpload, { fileId: id, body: buffer });
    await this.outbox.add(manager, {
      topic: FILE_UPLOADED,
      payload: { id, key } satisfies FileJob,
    });
  }

  /** Call after the transaction commits, so the job starts now and not at the next poll. */
  startJobs(): void {
    this.outbox.notify();
  }

  async remove(
    manager: EntityManager,
    { ownerType, purpose }: FileRule,
    ownerId: number,
  ): Promise<void> {
    await lockOwner(manager, { ownerType, ownerId });
    await this.delete(manager, { ownerType, ownerId, purpose });
  }

  /** For when the owner itself is deleted. */
  async removeAll(
    manager: EntityManager,
    ownerType: string,
    ownerId: number,
  ): Promise<void> {
    await lockOwner(manager, { ownerType, ownerId });
    await this.delete(manager, { ownerType, ownerId });
  }

  /** The files of several owners at once, oldest first. */
  async findFor(
    { ownerType, purpose }: FileRule,
    ownerIds: number[],
  ): Promise<File[]> {
    if (ownerIds.length === 0) return [];
    return this.dataSource.manager.find(File, {
      where: { ownerType, purpose, ownerId: In(ownerIds) },
      order: { id: 'ASC' },
    });
  }

  /** Null when it was already handled, or replaced or removed meanwhile. */
  async findUpload(id: number): Promise<{ file: File; body: Buffer } | null> {
    const upload = await this.dataSource.manager.findOne(FileUpload, {
      where: { fileId: id },
      relations: { file: true },
    });
    return upload?.file ? { file: upload.file, body: upload.body } : null;
  }

  /** Returns false when the file was replaced or removed, so nothing refers to it. */
  markReady(
    file: File,
    { single, mimeType }: FileRule,
    size: number,
  ): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      await lockOwner(manager, file);
      const { affected } = await manager.update(File, file.id, {
        status: 'ready',
        mimeType,
        size,
      });
      if (!affected) return false;
      await manager.delete(FileUpload, file.id);
      if (single) {
        const { ownerType, ownerId, purpose } = file;
        await this.delete(manager, {
          ownerType,
          ownerId,
          purpose,
          status: 'ready',
          id: Not(file.id),
        });
      }
      return true;
    });
  }

  /** A damaged file: trying again won't help, so its bytes go too. */
  async markUnusable(id: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.update(File, id, { status: 'failed' });
      await manager.delete(FileUpload, id);
    });
  }

  /** Every retry failed. The bytes stay, so the job can still be run again. */
  async markFailed(id: number): Promise<void> {
    await this.dataSource.manager.update(
      File,
      { id, status: 'processing' },
      { status: 'failed' },
    );
  }

  exists(id: number): Promise<boolean> {
    return this.dataSource.manager.existsBy(File, { id });
  }

  /** Deletes rows, and leaves the stored files to a job. */
  private async delete(
    manager: EntityManager,
    where: FindOptionsWhere<File>,
  ): Promise<void> {
    const files = await manager.find(File, {
      where,
      select: { id: true, key: true },
    });
    if (files.length === 0) return;
    await manager.delete(File, { id: In(files.map(({ id }) => id)) });
    await this.outbox.add(
      manager,
      files.map(({ id, key }) => ({
        topic: FILE_REMOVED,
        payload: { id, key } satisfies FileJob,
      })),
    );
  }
}

/** Until the transaction ends, changes to one owner's files happen one at a time. */
async function lockOwner(
  manager: EntityManager,
  { ownerType, ownerId }: Pick<File, 'ownerType' | 'ownerId'>,
): Promise<void> {
  await manager.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
    `files:${ownerType}:${ownerId}`,
  ]);
}

/** PostgreSQL refuses the null character, and a name has no use for the others. */
function cleanName(name: string): string {
  const printable = name.replace(/\p{Cc}/gu, '').trim();
  // Replaces half an emoji left by the cut.
  return Buffer.from(printable.slice(0, 255)).toString() || 'unnamed';
}
