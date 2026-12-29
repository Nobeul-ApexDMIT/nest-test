import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRoles1798333200000 implements MigrationInterface {
  name = 'AddRoles1798333200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "roles" (
        "id" SERIAL NOT NULL,
        "name" character varying(50) NOT NULL,
        "permissions" text array NOT NULL,
        "is_super" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_roles_name" UNIQUE ("name"),
        CONSTRAINT "PK_roles_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `INSERT INTO "roles" ("name", "permissions", "is_super") VALUES ('admin', '{}', true)`,
    );
    // RESTRICT: a role can't be deleted while users have it.
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD "role_id" integer,
        ADD CONSTRAINT "FK_users_role_id" FOREIGN KEY ("role_id")
          REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_users_role_id" ON "users" ("role_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "role_id"`);
    await queryRunner.query(`DROP TABLE "roles"`);
  }
}
