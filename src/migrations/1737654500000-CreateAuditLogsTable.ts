import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuditLogsTable1737654500000 implements MigrationInterface {
    name = 'CreateAuditLogsTable1737654500000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if table already exists
        const tableExists = await queryRunner.hasTable('audit_logs');
        if (tableExists) {
            return;
        }

        await queryRunner.query(`
            CREATE TABLE "audit_logs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "eventType" varchar NOT NULL,
                "userId" uuid,
                "email" varchar NOT NULL,
                "ipAddress" varchar,
                "userAgent" varchar,
                "metadata" jsonb,
                "createdAt" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "PK_audit_logs" PRIMARY KEY ("id")
            )
        `);

        // Create indexes for faster lookups
        await queryRunner.query(`
            CREATE INDEX "IDX_audit_logs_eventType" ON "audit_logs" ("eventType")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_audit_logs_userId" ON "audit_logs" ("userId")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_audit_logs_email" ON "audit_logs" ("email")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_audit_logs_createdAt" ON "audit_logs" ("createdAt")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `DROP INDEX IF EXISTS "IDX_audit_logs_createdAt"`
        );
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_audit_logs_email"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_audit_logs_userId"`);
        await queryRunner.query(
            `DROP INDEX IF EXISTS "IDX_audit_logs_eventType"`
        );
        await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);
    }
}
