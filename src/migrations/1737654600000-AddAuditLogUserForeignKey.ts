import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuditLogUserForeignKey1737654600000
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add foreign key constraint with ON DELETE SET NULL
        // This preserves audit logs even when users are deleted
        await queryRunner.query(`
            ALTER TABLE "audit_logs"
            ADD CONSTRAINT "FK_audit_logs_user"
            FOREIGN KEY ("userId")
            REFERENCES "users"("id")
            ON DELETE SET NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "audit_logs"
            DROP CONSTRAINT "FK_audit_logs_user"
        `);
    }
}
