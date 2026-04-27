import { injectable, inject } from 'inversify';
import { DataSource, Repository } from 'typeorm';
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
    revoke(id: string): Promise<void>;
    revokeAllForUser(userId: string): Promise<void>;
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

    async revoke(id: string): Promise<void> {
        await this.repo.update(id, { revokedAt: new Date() });
    }

    async revokeAllForUser(userId: string): Promise<void> {
        await this.repo.update(
            { userId, revokedAt: undefined },
            { revokedAt: new Date() }
        );
    }
}
