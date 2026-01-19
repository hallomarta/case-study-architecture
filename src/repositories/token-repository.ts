import { injectable, inject } from 'inversify';
import { DataSource, Repository } from 'typeorm';
import { RefreshToken } from '../entities/refresh-token';
import { TYPES } from '../lib';

export interface TokenRepository {
    create(userId: string, hashedToken: string, expiresAt: Date): Promise<RefreshToken>;
    findByToken(hashedToken: string): Promise<RefreshToken | null>;
    revokeToken(hashedToken: string): Promise<void>;
    revokeAllUserTokens(userId: string): Promise<void>;
    deleteExpiredTokens(): Promise<void>;
}

@injectable()
export class TokenRepositoryImpl implements TokenRepository {
    private repository: Repository<RefreshToken>;

    constructor(@inject(TYPES.DB) private dataSource: DataSource) {
        this.repository = dataSource.getRepository(RefreshToken);
    }

    async create(userId: string, hashedToken: string, expiresAt: Date): Promise<RefreshToken> {
        const token = this.repository.create({
            userId,
            token: hashedToken,
            expiresAt,
            revoked: false,
        });
        return this.repository.save(token);
    }

    async findByToken(hashedToken: string): Promise<RefreshToken | null> {
        return this.repository.findOne({
            where: {
                token: hashedToken,
                revoked: false,
            },
        });
    }

    async revokeToken(hashedToken: string): Promise<void> {
        await this.repository.update(
            { token: hashedToken },
            { revoked: true, revokedAt: new Date() }
        );
    }

    async revokeAllUserTokens(userId: string): Promise<void> {
        await this.repository.update(
            { userId, revoked: false },
            { revoked: true, revokedAt: new Date() }
        );
    }

    async deleteExpiredTokens(): Promise<void> {
        await this.repository
            .createQueryBuilder()
            .delete()
            .where('expiresAt < :now', { now: new Date() })
            .execute();
    }
}
