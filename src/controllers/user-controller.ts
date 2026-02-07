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

import { BaseController, TYPES } from '../lib';
import { UserService } from '../services/user-service';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';

@controller('/users')
export class UserController extends BaseController {
    constructor(
        @inject(TYPES.UserService) private userService: UserService,
    ) {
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
            return res.status(201).json(user);
        } catch (error: any) {
            // Generic message to prevent email enumeration (HIGH-04)
            if (error.message.includes('already exists')) {
                return res.status(409).json({ error: 'Registration failed' });
            }
            // Only expose validation errors, not internal details (MED-04)
            if (error.message.includes('must') || error.message.includes('Invalid')) {
                return res.status(400).json({ error: error.message });
            }
            return res.status(400).json({ error: 'Invalid registration data' });
        }
    }

    /**
     * POST /users/login
     * Authenticate and get JWT token
     */
    @httpPost('/login')
    async login(@request() req: Request, @response() res: Response) {
        try {
            const { email, password } = req.body;
            if (!email || !password) {
                return res
                    .status(400)
                    .json({ error: 'Email and password are required' });
            }
            const result = await this.userService.authenticate(email, password);
            return res.status(200).json(result);
        } catch (error: any) {
            // Always return generic message to prevent user enumeration
            return res.status(401).json({ error: 'Invalid credentials' });
        }
    }

    /**
     * GET /users/profile
     * Get current user profile (protected)
     */
    @httpGet('/profile', authMiddleware)
    async getProfile(@request() req: AuthenticatedRequest, @response() res: Response) {
        try {
            const profile = await this.userService.getProfile(req.userId!);
            return res.status(200).json(profile);
        } catch (error: any) {
            return res.status(404).json({ error: 'Profile not found' });
        }
    }

    /**
     * PUT /users/profile
     * Update current user profile (protected)
     */
    @httpPut('/profile', authMiddleware)
    async updateProfile(@request() req: AuthenticatedRequest, @response() res: Response) {
        try {
            const { firstName, lastName } = req.body;
            const updated = await this.userService.updateProfile(req.userId!, {
                firstName,
                lastName,
            });
            return res.status(200).json(updated);
        } catch (error: any) {
            if (error.message.includes('must') || error.message.includes('cannot')) {
                return res.status(400).json({ error: error.message });
            }
            return res.status(400).json({ error: 'Update failed' });
        }
    }
}
