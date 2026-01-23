import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLastLoginAtToUsers1737654300000 implements MigrationInterface {
    name = 'AddLastLoginAtToUsers1737654300000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "users" ADD COLUMN "lastLoginAt" timestamp
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "users" DROP COLUMN "lastLoginAt"
        `);
    }
}
