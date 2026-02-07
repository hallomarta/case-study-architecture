import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthenticatedRequest extends Request {
    userId?: string;
    userEmail?: string;
}

/** JWT verification options — must match signing options */
const JWT_VERIFY_OPTIONS: jwt.VerifyOptions = {
    algorithms: ['HS256'],
    issuer: 'case-study-auth',
    audience: 'case-study-api',
};

/**
 * Middleware to protect routes that require authentication.
 * Validates JWT token from Authorization header (Bearer <token>).
 */
export function authMiddleware(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Authorization token required' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error('JWT_SECRET not configured');
        }
        const decoded = jwt.verify(token, jwtSecret, JWT_VERIFY_OPTIONS) as {
            userId: string;
            email: string;
        };

        req.userId = decoded.userId;
        req.userEmail = decoded.email;

        next();
    } catch {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}
