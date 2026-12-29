import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPermissionModule1798336800000 implements MigrationInterface {
  name = 'AddPermissionModule1798336800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "permissions" ADD "module" character varying(50)`,
    );
    // Names already start with their module: users.read
    await queryRunner.query(
      `UPDATE "permissions" SET "module" = split_part("name", '.', 1)`,
    );
    await queryRunner.query(
      `ALTER TABLE "permissions" ALTER COLUMN "module" SET NOT NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "permissions" DROP COLUMN "module"`);
  }
}
