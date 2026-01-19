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

            const result = await this.userService.authenticate(email, password);
            res.status(200).json({
                accessToken: result.accessToken,
                refreshToken: result.refreshToken,
                expiresAt: result.expiresAt,
                user: {
                    id: result.user.id,
                    email: result.user.email,
                    firstName: result.user.firstName,
                    lastName: result.user.lastName,
                    createdAt: result.user.createdAt,
                    updatedAt: result.user.updatedAt,
                },
            });
        } catch (error: any) {
            this.handleError(error, res);
        }
    }

    /**
     * POST /users/refresh
     * Refresh access token using refresh token
     */
    @httpPost('/refresh')
    async refresh(@request() req: Request, @response() res: Response) {
        try {
            const { refreshToken } = req.body;

            if (!refreshToken) {
                throw new ValidationError(['Refresh token is required']);
            }

            const result = await this.userService.refreshAccessToken(refreshToken);

            res.status(200).json(result);
        } catch (error: any) {
            this.handleError(error, res);
        }
    }

    /**
     * POST /users/logout
     * Logout user by revoking refresh token
     */
    @httpPost('/logout')
    async logout(@request() req: Request, @response() res: Response) {
        try {
            const { refreshToken } = req.body;

            if (!refreshToken) {
                throw new ValidationError(['Refresh token is required']);
            }

            await this.userService.logout(refreshToken);

            res.status(200).json({
                message: 'Logged out successfully',
            });
        } catch (error: any) {
            this.handleError(error, res);
        }
    }

    /**
     * POST /users/logout-all
     * Logout user from all devices (protected route)
     */
    @httpPost('/logout-all', TYPES.AuthMiddleware)
    async logoutAll(@request() req: Request, @response() res: Response) {
        try {
            const userId = req.userId!;

            await this.userService.logoutAllDevices(userId);

            res.status(200).json({
                message: 'Logged out from all devices successfully',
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
        if (error.statusCode) {
            const response: any = { error: error.message };
            if (error.errors) {
                response.errors = error.errors;
            }            
            res.status(error.statusCode).json(response);
        } else {
            console.error('Unexpected error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    }
}
