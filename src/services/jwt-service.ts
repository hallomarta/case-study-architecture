import { injectable } from 'inversify';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

export interface JwtService {
    generateAccessToken(userId: string): string;
    generateRefreshToken(userId: string): string;
    verifyAccessToken(token: string): { userId: string };
    verifyRefreshToken(token: string): { userId: string };
    hashToken(token: string): string;
}

@injectable()
export class JwtServiceImpl implements JwtService {
    private readonly accessTokenSecret: string;
    private readonly refreshTokenSecret: string;
    private readonly accessTokenExpiry: string | number;
    private readonly refreshTokenExpiry: string;

    constructor() {
        this.accessTokenSecret = process.env.JWT_SECRET || 'fallback-secret-key';
        this.refreshTokenSecret = process.env.JWT_REFRESH_SECRET || 'fallback-refresh-secret';
        this.accessTokenExpiry = process.env.JWT_EXPIRES_IN || '15m';
        this.refreshTokenExpiry = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
        
        if (!process.env.JWT_SECRET) {
            console.warn('WARNING: JWT_SECRET not set in environment variables');
        }
        if (!process.env.JWT_REFRESH_SECRET) {
            console.warn('WARNING: JWT_REFRESH_SECRET not set in environment variables');
        }
    }

    generateAccessToken(userId: string): string {
        const payload = {
            userId,
        };

        // TODO: Couldn't resolve type casting here
        const token = jwt.sign(
            payload, 
            this.accessTokenSecret, 
            { expiresIn: this.accessTokenExpiry } as any
        );
        
        return token;
    }

    generateRefreshToken(userId: string): string {
        const payload = { userId };
        // TODO: Couldn't resolve type casting here
        const token = jwt.sign(payload, this.refreshTokenSecret, {
            expiresIn: this.refreshTokenExpiry,
        } as any);
        return token;
    }

    verifyAccessToken(token: string): { userId: string } {
        try {
            const payload = jwt.verify(token, this.accessTokenSecret) as {
                userId: string;
                iat?: number;
                exp?: number;
            };
            
            return { userId: payload.userId };
        } catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                throw new Error('Token has expired');
            }
            if (error instanceof jwt.JsonWebTokenError) {
                throw new Error('Invalid token');
            }
            throw new Error('Token verification failed');
        }
    }

    verifyRefreshToken(token: string): { userId: string } {
        try {
            const payload = jwt.verify(token, this.refreshTokenSecret) as {
                userId: string;
                iat?: number;
                exp?: number;
            };
            return { userId: payload.userId };
        } catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                throw new Error('Refresh token has expired');
            }
            if (error instanceof jwt.JsonWebTokenError) {
                throw new Error('Invalid refresh token');
            }
            throw new Error('Refresh token verification failed');
        }
    }

    hashToken(token: string): string {
        return crypto.createHash('sha256').update(token).digest('hex');
    }
}
