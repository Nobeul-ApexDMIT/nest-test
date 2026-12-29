import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { File } from './file.entity.js';

/** The bytes as they were sent, only until the background job has stored them. */
@Entity('file_uploads')
export class FileUpload {
  @PrimaryColumn({
    name: 'file_id',
    type: 'int',
    primaryKeyConstraintName: 'PK_file_uploads_file_id',
  })
  fileId: number;

  @OneToOne(() => File, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'file_id',
    foreignKeyConstraintName: 'FK_file_uploads_file_id',
  })
  file?: File;

  @Column({ type: 'bytea' })
  body: Buffer;
}
