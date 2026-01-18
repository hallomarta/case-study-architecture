import { injectable } from 'inversify';
import jwt from 'jsonwebtoken';

export interface JwtService {
    generateAccessToken(userId: string): string;
    verifyAccessToken(token: string): { userId: string };
}

@injectable()
export class JwtServiceImpl implements JwtService {
    private readonly accessTokenSecret: string;
    private readonly accessTokenExpiry: string | number;

    constructor() {
        this.accessTokenSecret = process.env.JWT_SECRET || 'fallback-secret-key';
        this.accessTokenExpiry = process.env.JWT_EXPIRES_IN || '15m';
        
        if (!process.env.JWT_SECRET) {
            console.warn('WARNING: JWT_SECRET not set in environment variables');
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
}
