import { injectable, inject } from 'inversify';
import { DataSource, Repository, IsNull, MoreThan, LessThan } from 'typeorm';
import { RefreshToken } from '../entities/refresh-token';
import { TYPES } from '../lib/types';

export interface CreateRefreshTokenDto {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    replacedByTokenId?: string;
}

export interface RefreshTokenRepository {
    create(data: CreateRefreshTokenDto): Promise<RefreshToken>;
    findByTokenHash(tokenHash: string): Promise<RefreshToken | null>;
    findActiveByTokenHash(tokenHash: string): Promise<RefreshToken | null>;
    revoke(id: string): Promise<void>;
    revokeByTokenHash(tokenHash: string): Promise<void>;
    revokeAllForUser(userId: string): Promise<void>;
    deleteAllExpired(): Promise<void>;
}

@injectable()
export class RefreshTokenRepositoryImpl implements RefreshTokenRepository {
    private readonly repo: Repository<RefreshToken>;

    constructor(@inject(TYPES.DB) dataSource: DataSource) {
        this.repo = dataSource.getRepository(RefreshToken);
    }

    async create(data: CreateRefreshTokenDto): Promise<RefreshToken> {
        const token = this.repo.create(data);
        return this.repo.save(token);
    }

    async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
        return this.repo.findOne({ where: { tokenHash }, relations: ['user'] });
    }

    async findActiveByTokenHash(
        tokenHash: string
    ): Promise<RefreshToken | null> {
        return this.repo.findOne({
            where: {
                tokenHash,
                revokedAt: IsNull(),
                expiresAt: MoreThan(new Date()),
            },
            relations: ['user'],
        });
    }

    async revoke(id: string): Promise<void> {
        await this.repo.update(id, { revokedAt: new Date() });
    }

    async revokeByTokenHash(tokenHash: string): Promise<void> {
        await this.repo.update(
            { tokenHash, revokedAt: IsNull() },
            { revokedAt: new Date() }
        );
    }

    async revokeAllForUser(userId: string): Promise<void> {
        await this.repo.update(
            { userId, revokedAt: IsNull() },
            { revokedAt: new Date() }
        );
    }

    async deleteAllExpired(): Promise<void> {
        await this.repo.delete({
            expiresAt: LessThan(new Date()),
        });
    }
}
