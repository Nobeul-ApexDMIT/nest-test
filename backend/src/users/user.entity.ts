import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Role } from '../roles/role.entity.js';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 254, unique: true })
  email: string;

  // Left out of every query unless it is selected explicitly.
  @Column({ name: 'password_hash', type: 'varchar', select: false })
  passwordHash: string;

  /** The profile picture's key in FileStorage. */
  @Column({ name: 'avatar_key', type: 'varchar', length: 255, nullable: true })
  avatarKey: string | null;

  @Index('IDX_users_role_id')
  @Column({ name: 'role_id', type: 'int', nullable: true })
  roleId: number | null;

  /** No role: an ordinary user, who can only manage their own account. */
  @ManyToOne(() => Role, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'role_id',
    foreignKeyConstraintName: 'FK_users_role_id',
  })
  role?: Role | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
