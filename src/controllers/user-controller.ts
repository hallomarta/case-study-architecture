import { Request, Response, NextFunction } from 'express';
import { inject } from 'inversify';
import * as jwt from 'jsonwebtoken';
import {
    controller,
    httpPost,
    httpGet,
    httpPut,
    request,
    response,
} from 'inversify-express-utils';
import { BaseController } from '../lib/base-controller';
import {
    UserService,
    RegisterUserDto,
    UpdateProfileDto,
    ValidationError,
    ConflictError,
    UnauthorizedError,
    NotFoundError,
} from '../services/user-service';

// Extend Express Request to include user info from JWT
interface AuthRequest extends Request {
    user?: {
        userId: string;
        email: string;
    };
}

/**
 * JWT Authentication Middleware
 * Validates JWT token from Authorization header and attaches user info to request
 */
const requireAuth = (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authorization token required' });
        return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    if (!token) {
        res.status(401).json({ error: 'Authorization token required' });
        return;
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        res.status(500).json({
            error: 'JWT_SECRET environment variable is not set',
        });
        return;
    }

    try {
        const decoded = jwt.verify(token, jwtSecret) as {
            userId: string;
            email: string;
        };

        // Attach user info to request
        req.user = {
            userId: decoded.userId,
            email: decoded.email,
        };

        next();
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            res.status(401).json({ error: 'Token expired' });
            return;
        }
        if (error instanceof jwt.JsonWebTokenError) {
            res.status(401).json({ error: 'Invalid token' });
            return;
        }
        res.status(401).json({ error: 'Authentication failed' });
    }
};

@controller('/users')
export class UserController extends BaseController {
    constructor(
        @inject(Symbol.for('UserService'))
        private userService: UserService
    ) {
        super();
    }

    /**
     * POST /users/register
     * Register a new user
     */
    @httpPost('/register')
    async register(
        @request() req: Request,
        @response() res: Response
    ): Promise<void> {
        try {
            const userData: RegisterUserDto = req.body;
            const user = await this.userService.register(userData);
            res.status(201).json(user);
        } catch (error: any) {
            if (error instanceof ValidationError) {
                res.status(400).json({ error: error.message });
                return;
            }
            if (error instanceof ConflictError) {
                res.status(409).json({ error: error.message });
                return;
            }
            res.status(500).json({ error: 'Internal server error' });
        }
    }

    /**
     * POST /users/login
     * Authenticate user and get JWT token
     */
    @httpPost('/login')
    async login(
        @request() req: Request,
        @response() res: Response
    ): Promise<void> {
        try {
            const { email, password } = req.body;
            const token = await this.userService.authenticate(email, password);
            res.status(200).json({ token });
        } catch (error: any) {
            if (error instanceof ValidationError) {
                res.status(400).json({ error: error.message });
                return;
            }
            if (error instanceof UnauthorizedError) {
                res.status(401).json({ error: error.message });
                return;
            }
            res.status(500).json({ error: 'Internal server error' });
        }
    }

    /**
     * GET /users/profile
     * Get current user profile (protected)
     */
    @httpGet('/profile', requireAuth)
    async getProfile(
        @request() req: AuthRequest,
        @response() res: Response
    ): Promise<void> {
        try {
            // req.user is guaranteed to exist by requireAuth middleware
            const profile = await this.userService.getProfile(
                req.user!.userId
            );
            res.status(200).json(profile);
        } catch (error: any) {
            if (error instanceof ValidationError) {
                res.status(400).json({ error: error.message });
                return;
            }
            if (error instanceof NotFoundError) {
                res.status(404).json({ error: error.message });
                return;
            }
            res.status(500).json({ error: 'Internal server error' });
        }
    }

    /**
     * PUT /users/profile
     * Update current user profile (protected)
     */
    @httpPut('/profile', requireAuth)
    async updateProfile(
        @request() req: AuthRequest,
        @response() res: Response
    ): Promise<void> {
        try {
            // req.user is guaranteed to exist by requireAuth middleware
            const updateData: UpdateProfileDto = req.body;
            const updatedProfile = await this.userService.updateProfile(
                req.user!.userId,
                updateData
            );
            res.status(200).json(updatedProfile);
        } catch (error: any) {
            if (error instanceof ValidationError) {
                res.status(400).json({ error: error.message });
                return;
            }
            if (error instanceof NotFoundError) {
                res.status(404).json({ error: error.message });
                return;
            }
            res.status(500).json({ error: 'Internal server error' });
        }
    }
}
