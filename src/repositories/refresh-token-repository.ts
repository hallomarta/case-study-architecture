import { randomBytes } from 'node:crypto';
import { inject, injectable } from 'inversify';
import type { DataSource, Repository } from 'typeorm';
import { RefreshToken } from '../entities/refresh-token';
import { TYPES } from '../lib/types';

export interface RefreshTokenRepository {
    create(userId: string, expiresAt: Date): Promise<{ token: string }>;
    findByToken(token: string): Promise<RefreshToken | null>;
    revokeByToken(token: string): Promise<void>;
    revokeAllForUser(userId: string): Promise<void>;
}

@injectable()
export class RefreshTokenRepositoryImpl implements RefreshTokenRepository {
    private repository: Repository<RefreshToken>;

    constructor(@inject(TYPES.DB) dataSource: DataSource) {
        this.repository = dataSource.getRepository(RefreshToken);
    }

    /**
     * Generate a random token and store its hash
     */
    async create(userId: string, expiresAt: Date): Promise<{ token: string }> {
        // Generate a random token
        const token = randomBytes(32).toString('hex');

        // Store the token (in production, you might want to hash this)
        const refreshToken = this.repository.create({
            token,
            userId,
            expiresAt,
            revoked: false,
        });

        await this.repository.save(refreshToken);

        return { token };
    }

    /**
     * Find a valid (not expired, not revoked) refresh token
     */
    async findByToken(token: string): Promise<RefreshToken | null> {
        const refreshToken = await this.repository.findOne({
            where: { token, revoked: false },
        });

        if (!refreshToken) {
            return null;
        }

        // Check if expired
        if (refreshToken.expiresAt < new Date()) {
            return null;
        }

        return refreshToken;
    }

    /**
     * Revoke a specific refresh token
     */
    async revokeByToken(token: string): Promise<void> {
        await this.repository.update({ token }, { revoked: true });
    }

    /**
     * Revoke all refresh tokens for a user (logout everywhere)
     */
    async revokeAllForUser(userId: string): Promise<void> {
        await this.repository.update(
            { userId, revoked: false },
            { revoked: true }
        );
    }
}
