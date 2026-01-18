import { Request, Response } from 'express';
import { inject } from 'inversify';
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
import { requireAuth, AuthRequest } from '../lib/middlewares/auth';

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
            const profile = await this.userService.getProfile(req.user.id);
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
                req.user.id,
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
