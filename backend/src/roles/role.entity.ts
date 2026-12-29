import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

@Entity('roles')
@Unique('UQ_roles_name', ['name'])
export class Role {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_roles_id' })
  id: number;

  @Column({ type: 'varchar', length: 50 })
  name: string;

  @Column({ type: 'text', array: true })
  permissions: string[];

  /** The built-in admin: has every permission, and the API can't change it. */
  @Column({ name: 'is_super', type: 'boolean', default: false })
  isSuper: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
