import { Request, Response as ExpressResponse } from 'express';
import { inject } from 'inversify';
import {
    Controller,
    Post,
    Get,
    Put,
    Body,
    Response,
    Request as Req,
} from '@inversifyjs/http-core';
import { TYPES } from '../lib/types';
import type { UserService } from '../services/user-service';
import {
    EmailAlreadyExistsError,
    InvalidCredentialsError,
    UserNotFoundError,
} from '../services/user-service';
import {
    registerUserSchema,
    loginUserSchema,
    updateProfileSchema,
} from '../schemas/user.schema';
import { ZodError } from 'zod';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';

@Controller('/users')
export class UserController {
    constructor(
        @inject(TYPES.UserService) private userService: UserService
    ) {}

    @Post('/register')
    async register(
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        try {
            // Validate request body with Zod
            const validatedData = registerUserSchema.parse(body);

            // Register the user
            const user = await this.userService.register(validatedData);

            return res.status(201).json(user);
        } catch (error) {
            if (error instanceof ZodError) {
                const errors = error.issues.map((issue) => ({
                    field: issue.path.join('.'),
                    message: issue.message,
                }));
                return res.status(400).json({ errors });
            }

            if (error instanceof EmailAlreadyExistsError) {
                return res.status(409).json({ error: error.message });
            }

            console.error('Registration error:', error);
            return res.status(500).json({ error: 'Internal server error' });
        }
    }

    @Post('/login')
    async login(
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        try {
            // Validate request body with Zod
            const validatedData = loginUserSchema.parse(body);

            // Authenticate the user
            const result = await this.userService.authenticate(validatedData);

            return res.status(200).json(result);
        } catch (error) {
            if (error instanceof ZodError) {
                const errors = error.issues.map((issue) => ({
                    field: issue.path.join('.'),
                    message: issue.message,
                }));
                return res.status(400).json({ errors });
            }

            if (error instanceof InvalidCredentialsError) {
                return res.status(401).json({ error: error.message });
            }

            console.error('Login error:', error);
            return res.status(500).json({ error: 'Internal server error' });
        }
    }

    @Get('/profile')
    async getProfile(
        @Req() req: Request,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        try {
            const authenticatedReq = req as AuthenticatedRequest;
            const userId = authenticatedReq.user?.userId;

            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const user = await this.userService.getProfile(userId);
            return res.status(200).json(user);
        } catch (error) {
            if (error instanceof UserNotFoundError) {
                return res.status(404).json({ error: error.message });
            }

            console.error('Get profile error:', error);
            return res.status(500).json({ error: 'Internal server error' });
        }
    }

    @Put('/profile')
    async updateProfile(
        @Req() req: Request,
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        try {
            const authenticatedReq = req as AuthenticatedRequest;
            const userId = authenticatedReq.user?.userId;

            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            // Validate request body with Zod
            const validatedData = updateProfileSchema.parse(body);

            const user = await this.userService.updateProfile(
                userId,
                validatedData
            );
            return res.status(200).json(user);
        } catch (error) {
            if (error instanceof ZodError) {
                const errors = error.issues.map((issue) => ({
                    field: issue.path.join('.'),
                    message: issue.message,
                }));
                return res.status(400).json({ errors });
            }

            if (error instanceof UserNotFoundError) {
                return res.status(404).json({ error: error.message });
            }

            console.error('Update profile error:', error);
            return res.status(500).json({ error: 'Internal server error' });
        }
    }
}
