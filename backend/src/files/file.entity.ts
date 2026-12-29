import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

export type FileStatus = 'processing' | 'ready' | 'failed';

/**
 * Every uploaded file, whatever it belongs to. ownerType and ownerId point at
 * the owner ("user" 5), and purpose says what the file is for ("avatar").
 * PostgreSQL can't check such a link, so whoever deletes an owner must also
 * call FilesRepository.removeAll().
 */
@Entity('files')
@Unique('UQ_files_key', ['key'])
@Check('CHK_files_status', `"status" IN ('processing', 'ready', 'failed')`)
@Index('IDX_files_owner', ['ownerType', 'ownerId', 'purpose'])
export class File {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_files_id' })
  id: number;

  @Column({ name: 'owner_type', type: 'varchar', length: 50 })
  ownerType: string;

  @Column({ name: 'owner_id', type: 'int' })
  ownerId: number;

  @Column({ type: 'varchar', length: 50 })
  purpose: string;

  /** Where it is in storage. The link is made from this: StorageDisk.url(key). */
  @Column({ type: 'varchar', length: 255 })
  key: string;

  /** The name on the uploader's computer. Only for display: anyone can choose it. */
  @Column({ name: 'original_name', type: 'varchar', length: 255 })
  originalName: string;

  /** Of the stored file, so unknown until it is ready. */
  @Column({ name: 'mime_type', type: 'varchar', length: 100, nullable: true })
  mimeType: string | null;

  /** In bytes, of the stored file. */
  @Column({ type: 'int', nullable: true })
  size: number | null;

  @Column({ type: 'varchar', length: 20 })
  status: FileStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
