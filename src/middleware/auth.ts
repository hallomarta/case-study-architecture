import { Request, Response, NextFunction } from 'express';
import { inject } from 'inversify';
import { BaseMiddleware } from 'inversify-express-utils';
import { JwtService } from '../services/jwt-service';
import { TYPES } from '../lib';

/**
 * Authentication Middleware
 * Verifies JWT token and attaches userId to request
 */
export class AuthMiddleware extends BaseMiddleware {
    constructor(@inject(TYPES.JwtService) private jwtService: JwtService) {
        super();
    }

    public handler(req: Request, res: Response, next: NextFunction): void {
        try {
            const authHeader = req.headers.authorization;
            
            if (!authHeader) {
                res.status(401).json({ 
                    error: 'Authorization header missing' 
                });
                return;
            }

            const parts = authHeader.split(' ');            
            if (parts.length !== 2 || parts[0] !== 'Bearer') {
                res.status(401).json({ 
                    error: 'Invalid Authorization format. Use: Bearer <token>' 
                });
                return;
            }

            const token = parts[1];
            
            if (!token) {
                res.status(401).json({ 
                    error: 'Token missing' 
                });
                return;
            }

            const { userId } = this.jwtService.verifyAccessToken(token);
            req.userId = userId;
            next();            
        } catch (error: any) {
            res.status(401).json({ 
                error: error.message || 'Invalid or expired token' 
            });
        }
    }
}
