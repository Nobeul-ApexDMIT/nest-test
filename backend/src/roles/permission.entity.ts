import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

/** Filled by PermissionsSeeder, never through the API. */
@Entity('permissions')
@Unique('UQ_permissions_name', ['name'])
export class Permission {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_permissions_id' })
  id: number;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  description: string;
}
