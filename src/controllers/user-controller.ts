import { Request, Response } from 'express';
import { inject } from 'inversify';
import {
    controller,
    httpPost,
    request,
    response,
} from 'inversify-express-utils';
import { BaseController } from '../lib/base-controller';
import { TYPES } from '../lib/types';
import type { UserService } from '../services/user-service';
import { EmailAlreadyExistsError } from '../services/user-service';
import { registerUserSchema } from '../schemas/user.schema';
import { ZodError } from 'zod';

@controller('/users')
export class UserController extends BaseController {
    constructor(
        @inject(TYPES.UserService) private userService: UserService
    ) {
        super();
    }

    @httpPost('/register')
    async register(
        @request() req: Request,
        @response() res: Response
    ): Promise<Response> {
        try {
            // Validate request body with Zod
            const validatedData = registerUserSchema.parse(req.body);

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
}
