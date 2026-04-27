import { injectable, inject } from 'inversify';
import { DataSource, Repository } from 'typeorm';
import { PasswordResetToken } from '../entities/password-reset-token';
import { TYPES } from '../lib/types';

export interface CreatePasswordResetTokenDto {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
}

export interface PasswordResetTokenRepository {
    create(data: CreatePasswordResetTokenDto): Promise<PasswordResetToken>;
    findByTokenHash(tokenHash: string): Promise<PasswordResetToken | null>;
    markAsUsed(id: string): Promise<void>;
    revokeAllForUser(userId: string): Promise<void>;
}

@injectable()
export class PasswordResetTokenRepositoryImpl
    implements PasswordResetTokenRepository
{
    private readonly repo: Repository<PasswordResetToken>;

    constructor(@inject(TYPES.DB) dataSource: DataSource) {
        this.repo = dataSource.getRepository(PasswordResetToken);
    }

    async create(
        data: CreatePasswordResetTokenDto
    ): Promise<PasswordResetToken> {
        const token = this.repo.create(data);
        return this.repo.save(token);
    }

    async findByTokenHash(
        tokenHash: string
    ): Promise<PasswordResetToken | null> {
        return this.repo.findOne({ where: { tokenHash }, relations: ['user'] });
    }

    async markAsUsed(id: string): Promise<void> {
        await this.repo.update(id, { usedAt: new Date() });
    }

    async revokeAllForUser(userId: string): Promise<void> {
        await this.repo.update(
            { userId },
            { usedAt: new Date() }
        );
    }
}
