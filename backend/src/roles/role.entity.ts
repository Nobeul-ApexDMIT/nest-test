import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Permission } from './permission.entity.js';

@Entity('roles')
@Unique('UQ_roles_name', ['name'])
export class Role {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_roles_id' })
  id: number;

  @Column({ type: 'varchar', length: 50 })
  name: string;

  @ManyToMany(() => Permission)
  @JoinTable({
    name: 'role_permissions',
    joinColumn: {
      name: 'role_id',
      foreignKeyConstraintName: 'FK_role_permissions_role_id',
    },
    inverseJoinColumn: {
      name: 'permission_id',
      foreignKeyConstraintName: 'FK_role_permissions_permission_id',
    },
  })
  permissions: Permission[];

  /** The built-in admin role: the API can't change it, PermissionsSeeder does. */
  @Column({ name: 'is_system', type: 'boolean', default: false })
  isSystem: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
