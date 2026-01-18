import { Request, Response } from 'express';
import { inject } from 'inversify';
import {
    controller,
    httpGet,
    httpPost,
    httpPut,
    request,
    response,
} from 'inversify-express-utils';
import { UserService } from '../services/user-service';
import { BaseController, TYPES } from '../lib';
import { 
    ValidationError, 
    ConflictError, 
    AuthenticationError,
    NotFoundError 
} from '../lib/errors';

/**
 * User Controller
 * Handles all user-related HTTP endpoints
 */
@controller('/users')
export class UserController extends BaseController {
    constructor(@inject(TYPES.UserService) private userService: UserService) {
        super();
    }

    /**
     * POST /users/register
     * Register a new user
     */
    @httpPost('/register')
    async register(@request() req: Request, @response() res: Response) {
        try {
            const { email, password, firstName, lastName } = req.body;

            const user = await this.userService.register({
                email,
                password,
                firstName,
                lastName,
            });

            res.status(201).json({
                id: user.id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt,
            });
        } catch (error: any) {
            this.handleError(error, res);
        }
    }

    /**
     * POST /users/login
     * Authenticate user and return JWT token
     */
    @httpPost('/login')
    async login(@request() req: Request, @response() res: Response) {
        try {
            const { email, password } = req.body;

            const { user, token } = await this.userService.authenticate(
                email,
                password
            );

            res.status(200).json({
                token,
                expiresIn: 15 * 60,
                user: {
                    id: user.id,
                    email: user.email,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    createdAt: user.createdAt,
                    updatedAt: user.updatedAt,
                },
            });
        } catch (error: any) {
            this.handleError(error, res);
        }
    }

    /**
     * GET /users/profile
     * Get current user profile (protected route)
     */
    @httpGet('/profile', TYPES.AuthMiddleware)
    async getProfile(@request() req: Request, @response() res: Response) {
        try {
            const userId = req.userId!;

            const user = await this.userService.getProfile(userId);

            res.status(200).json({
                id: user.id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt,
            });
        } catch (error: any) {
            this.handleError(error, res);
        }
    }

    /**
     * PUT /users/profile
     * Update current user profile (protected route)
     */
    @httpPut('/profile', TYPES.AuthMiddleware)
    async updateProfile(@request() req: Request, @response() res: Response) {
        try {
            const userId = req.userId!;
            const { firstName, lastName } = req.body;

            const user = await this.userService.updateProfile(userId, {
                firstName,
                lastName,
            });

            res.status(200).json({
                id: user.id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt,
            });
        } catch (error: any) {
            this.handleError(error, res);
        }
    }

    /**
     * Handle errors and return appropriate HTTP status codes
     */
    private handleError(error: any, res: Response): void {
        if (error instanceof ValidationError) {
            res.status(400).json({ errors: error.errors });
        } else if (error instanceof ConflictError) {
            res.status(409).json({ error: error.message });
        } else if (error instanceof AuthenticationError) {
            res.status(401).json({ error: error.message });
        } else if (error instanceof NotFoundError) {
            res.status(404).json({ error: error.message });
        } else {
            console.error('Unexpected error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    }
}
