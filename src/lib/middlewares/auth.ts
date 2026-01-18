import { Request, Response, NextFunction } from 'express';
import * as jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../../services/user-service';

/**
 * Extended Express Request type with authenticated user information
 */
export interface AuthRequest extends Request {
    user: {
        id: string;
        email: string;
    };
}

/**
 * JWT Authentication Middleware
 * Validates JWT token from Authorization header and attaches user info to request
 *
 * @throws UnauthorizedError if token is missing, invalid, or expired
 */
export const requireAuth = (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedError('Authorization token required');
    }

    const token = authHeader.substring(7).trim(); // Remove 'Bearer ' prefix and trim

    if (!token) {
        throw new UnauthorizedError('Authorization token required');
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        throw new Error('JWT_SECRET environment variable is not set');
    }

    try {
        // Explicitly specify algorithms for security (prevent algorithm confusion attacks)
        const decoded = jwt.verify(token, jwtSecret, {
            algorithms: ['HS256'],
        }) as {
            userId: string;
            email: string;
        };

        // Validate decoded payload structure
        if (!decoded.userId || !decoded.email) {
            throw new UnauthorizedError('Invalid token payload');
        }

        // Attach user info to request, mapping userId to id for consistency with entity
        req.user = {
            id: decoded.userId,
            email: decoded.email,
        };

        next();
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            throw new UnauthorizedError('Token expired');
        }
        if (error instanceof jwt.JsonWebTokenError) {
            throw new UnauthorizedError('Invalid token');
        }
        if (error instanceof UnauthorizedError) {
            throw error;
        }
        throw new UnauthorizedError('Authentication failed');
    }
};
