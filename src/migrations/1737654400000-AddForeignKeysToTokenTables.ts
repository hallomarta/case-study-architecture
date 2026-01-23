import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddForeignKeysToTokenTables1737654400000
    implements MigrationInterface
{
    name = 'AddForeignKeysToTokenTables1737654400000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add foreign key to refresh_tokens
        await queryRunner.query(`
            ALTER TABLE "refresh_tokens"
            ADD CONSTRAINT "FK_refresh_tokens_userId"
            FOREIGN KEY ("userId") REFERENCES "users"("id")
            ON DELETE CASCADE
        `);

        // Add foreign key to password_reset_tokens
        await queryRunner.query(`
            ALTER TABLE "password_reset_tokens"
            ADD CONSTRAINT "FK_password_reset_tokens_userId"
            FOREIGN KEY ("userId") REFERENCES "users"("id")
            ON DELETE CASCADE
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "password_reset_tokens"
            DROP CONSTRAINT "FK_password_reset_tokens_userId"
        `);

        await queryRunner.query(`
            ALTER TABLE "refresh_tokens"
            DROP CONSTRAINT "FK_refresh_tokens_userId"
        `);
    }
}
