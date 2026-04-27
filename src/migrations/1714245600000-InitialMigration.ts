import {
    MigrationInterface,
    QueryRunner,
    Table,
    TableForeignKey,
    TableIndex,
} from 'typeorm';

export class InitialMigration1714245600000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Users table
        await queryRunner.createTable(
            new Table({
                name: 'users',
                columns: [
                    {
                        name: 'id',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'uuid'
                                : 'varchar',
                        isPrimary: true,
                        generationStrategy: 'uuid',
                        default:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'uuid_generate_v4()'
                                : undefined,
                    },
                    {
                        name: 'email',
                        type: 'varchar',
                        isUnique: true,
                    },
                    {
                        name: 'password',
                        type: 'varchar',
                    },
                    {
                        name: 'firstName',
                        type: 'varchar',
                    },
                    {
                        name: 'lastName',
                        type: 'varchar',
                    },
                    {
                        name: 'createdAt',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'timestamp'
                                : 'datetime',
                        default: 'CURRENT_TIMESTAMP',
                    },
                    {
                        name: 'updatedAt',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'timestamp'
                                : 'datetime',
                        default: 'CURRENT_TIMESTAMP',
                    },
                ],
            }),
            true
        );

        // Refresh Tokens table
        await queryRunner.createTable(
            new Table({
                name: 'refresh_tokens',
                columns: [
                    {
                        name: 'id',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'uuid'
                                : 'varchar',
                        isPrimary: true,
                        generationStrategy: 'uuid',
                        default:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'uuid_generate_v4()'
                                : undefined,
                    },
                    {
                        name: 'userId',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'uuid'
                                : 'varchar',
                    },
                    {
                        name: 'tokenHash',
                        type: 'varchar',
                        isUnique: true,
                    },
                    {
                        name: 'expiresAt',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'timestamp'
                                : 'datetime',
                    },
                    {
                        name: 'createdAt',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'timestamp'
                                : 'datetime',
                        default: 'CURRENT_TIMESTAMP',
                    },
                    {
                        name: 'revokedAt',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'timestamp'
                                : 'datetime',
                        isNullable: true,
                    },
                    {
                        name: 'replacedByTokenId',
                        type: 'varchar',
                        isNullable: true,
                    },
                ],
            }),
            true
        );

        await queryRunner.createForeignKey(
            'refresh_tokens',
            new TableForeignKey({
                columnNames: ['userId'],
                referencedColumnNames: ['id'],
                referencedTableName: 'users',
                onDelete: 'CASCADE',
            })
        );

        await queryRunner.createIndex(
            'refresh_tokens',
            new TableIndex({
                name: 'IDX_REFRESH_TOKENS_USER_ID',
                columnNames: ['userId'],
            })
        );

        // Password Reset Tokens table
        await queryRunner.createTable(
            new Table({
                name: 'password_reset_tokens',
                columns: [
                    {
                        name: 'id',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'uuid'
                                : 'varchar',
                        isPrimary: true,
                        generationStrategy: 'uuid',
                        default:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'uuid_generate_v4()'
                                : undefined,
                    },
                    {
                        name: 'userId',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'uuid'
                                : 'varchar',
                    },
                    {
                        name: 'tokenHash',
                        type: 'varchar',
                        isUnique: true,
                    },
                    {
                        name: 'expiresAt',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'timestamp'
                                : 'datetime',
                    },
                    {
                        name: 'createdAt',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'timestamp'
                                : 'datetime',
                        default: 'CURRENT_TIMESTAMP',
                    },
                    {
                        name: 'usedAt',
                        type:
                            queryRunner.connection.options.type === 'postgres'
                                ? 'timestamp'
                                : 'datetime',
                        isNullable: true,
                    },
                ],
            }),
            true
        );

        await queryRunner.createForeignKey(
            'password_reset_tokens',
            new TableForeignKey({
                columnNames: ['userId'],
                referencedColumnNames: ['id'],
                referencedTableName: 'users',
                onDelete: 'CASCADE',
            })
        );

        await queryRunner.createIndex(
            'password_reset_tokens',
            new TableIndex({
                name: 'IDX_PASSWORD_RESET_TOKENS_USER_ID',
                columnNames: ['userId'],
            })
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable('password_reset_tokens');
        await queryRunner.dropTable('refresh_tokens');
        await queryRunner.dropTable('users');
    }
}
