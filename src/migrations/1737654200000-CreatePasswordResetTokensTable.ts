import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePasswordResetTokensTable1737654200000
    implements MigrationInterface
{
    name = 'CreatePasswordResetTokensTable1737654200000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if table already exists
        const tableExists = await queryRunner.hasTable('password_reset_tokens');
        if (tableExists) {
            return;
        }

        await queryRunner.query(`
            CREATE TABLE "password_reset_tokens" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "token" varchar NOT NULL,
                "userId" uuid NOT NULL,
                "expiresAt" timestamp NOT NULL,
                "used" boolean NOT NULL DEFAULT false,
                "createdAt" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "PK_password_reset_tokens" PRIMARY KEY ("id")
            )
        `);

        // Create indexes for faster lookups
        await queryRunner.query(`
            CREATE INDEX "IDX_password_reset_tokens_token" ON "password_reset_tokens" ("token")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_password_reset_tokens_userId" ON "password_reset_tokens" ("userId")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `DROP INDEX IF EXISTS "IDX_password_reset_tokens_userId"`
        );
        await queryRunner.query(
            `DROP INDEX IF EXISTS "IDX_password_reset_tokens_token"`
        );
        await queryRunner.query(`DROP TABLE IF EXISTS "password_reset_tokens"`);
    }
}
