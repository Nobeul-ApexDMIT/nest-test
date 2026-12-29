import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFiles1798340400000 implements MigrationInterface {
  name = 'CreateFiles1798340400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "files" (
        "id" SERIAL NOT NULL,
        "owner_type" character varying(50) NOT NULL,
        "owner_id" integer NOT NULL,
        "purpose" character varying(50) NOT NULL,
        "key" character varying(255) NOT NULL,
        "original_name" character varying(255) NOT NULL,
        "mime_type" character varying(100),
        "size" integer,
        "status" character varying(20) NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_files_key" UNIQUE ("key"),
        CONSTRAINT "CHK_files_status"
          CHECK ("status" IN ('processing', 'ready', 'failed')),
        CONSTRAINT "PK_files_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_files_owner" ON "files" ("owner_type", "owner_id", "purpose")`,
    );
    // Uploads waiting for the background job.
    await queryRunner.query(`
      CREATE TABLE "file_uploads" (
        "file_id" integer NOT NULL,
        "body" bytea NOT NULL,
        CONSTRAINT "PK_file_uploads_file_id" PRIMARY KEY ("file_id"),
        CONSTRAINT "FK_file_uploads_file_id" FOREIGN KEY ("file_id")
          REFERENCES "files"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "file_uploads"`);
    await queryRunner.query(`DROP TABLE "files"`);
  }
}
