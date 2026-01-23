import { Response as ExpressResponse } from 'express';
import { inject } from 'inversify';
import { Controller, Post, Body, Response } from '@inversifyjs/http-core';
import { TYPES } from '../lib/types';
import type { UserService } from '../services/user-service';
import {
    EmailAlreadyExistsError,
    InvalidCredentialsError,
} from '../services/user-service';
import { registerUserSchema, loginUserSchema } from '../schemas/user.schema';
import { ZodError } from 'zod';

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
}
