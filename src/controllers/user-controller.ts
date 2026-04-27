import { Router, Request, Response } from 'express';

import { UserService } from '../services/user-service';
import { AppError } from '../lib/errors';
import { authMiddleware } from '../middleware/auth-middleware';
import { JwtPayload } from '../middleware/auth-middleware';

// ─── Validation helpers ───────────────────────────────────────────────────────

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email: unknown): string | null {
    if (typeof email !== 'string' || !email || !EMAIL_REGEX.test(email)) {
        return 'A valid email address is required';
    }
    return null;
}

function validatePassword(password: unknown): string | null {
    if (typeof password !== 'string' || !password) {
        return 'Password is required';
    }
    if (password.length < 8) {
        return 'Password must be at least 8 characters long';
    }
    if (!/[A-Z]/.test(password)) {
        return 'Password must contain at least one uppercase letter';
    }
    if (!/[a-z]/.test(password)) {
        return 'Password must contain at least one lowercase letter';
    }
    if (!/[0-9]/.test(password)) {
        return 'Password must contain at least one numeric digit';
    }
    return null;
}

// ─── Controller ───────────────────────────────────────────────────────────────

export class UserController {
    public readonly router: Router;

    constructor(private readonly userService: UserService) {
        this.router = Router();
        this.registerRoutes();
    }

    private registerRoutes(): void {
        // Public routes
        this.router.post('/register', this.register.bind(this));
        this.router.post('/login', this.login.bind(this));

        // Protected routes
        this.router.get('/profile', authMiddleware, this.getProfile.bind(this));
        this.router.put('/profile', authMiddleware, this.updateProfile.bind(this));
    }

    // ── POST /register ────────────────────────────────────────────────────────

    private async register(req: Request, res: Response): Promise<void> {
        try {
            const { email, password, firstName, lastName } = req.body ?? {};

            // Validate required fields presence
            if (!firstName || typeof firstName !== 'string') {
                res.status(400).json({ error: 'firstName is required' });
                return;
            }
            if (!lastName || typeof lastName !== 'string') {
                res.status(400).json({ error: 'lastName is required' });
                return;
            }

            const emailError = validateEmail(email);
            if (emailError) {
                res.status(400).json({ error: emailError });
                return;
            }

            const passwordError = validatePassword(password);
            if (passwordError) {
                res.status(400).json({ error: passwordError });
                return;
            }

            const profile = await this.userService.register({
                email,
                password,
                firstName,
                lastName,
            });

            res.status(201).json(profile);
        } catch (err) {
            this.handleError(err, res);
        }
    }

    // ── POST /login ───────────────────────────────────────────────────────────

    private async login(req: Request, res: Response): Promise<void> {
        try {
            const { email, password } = req.body ?? {};

            if (!email || typeof email !== 'string') {
                res.status(400).json({ error: 'Email is required' });
                return;
            }
            if (!password || typeof password !== 'string') {
                res.status(400).json({ error: 'Password is required' });
                return;
            }

            const result = await this.userService.authenticate(email, password);
            res.status(200).json(result);
        } catch (err) {
            this.handleError(err, res);
        }
    }

    // ── GET /profile ──────────────────────────────────────────────────────────

    private async getProfile(_req: Request, res: Response): Promise<void> {
        try {
            const user = res.locals.user as JwtPayload;
            const profile = await this.userService.getProfile(user.userId);
            res.status(200).json(profile);
        } catch (err) {
            this.handleError(err, res);
        }
    }

    // ── PUT /profile ──────────────────────────────────────────────────────────
    private async updateProfile(req: Request, res: Response): Promise<void> {
        try {
            const user = res.locals.user as JwtPayload;
            const { firstName, lastName } = req.body ?? {};

            const updateData: { firstName?: string; lastName?: string } = {};

            if (firstName !== undefined) {
                if (typeof firstName !== 'string' || firstName.trim().length === 0) {
                    res.status(400).json({ error: 'firstName must be a non-empty string' });
                    return;
                }
                updateData.firstName = firstName.trim();
            }

            if (lastName !== undefined) {
                if (typeof lastName !== 'string' || lastName.trim().length === 0) {
                    res.status(400).json({ error: 'lastName must be a non-empty string' });
                    return;
                }
                updateData.lastName = lastName.trim();
            }

            if (Object.keys(updateData).length === 0) {
                res.status(400).json({
                    error: 'At least one of firstName or lastName must be provided',
                });
                return;
            }

            const profile = await this.userService.updateProfile(user.userId, updateData);
            res.status(200).json(profile);
        } catch (err) {
            this.handleError(err, res);
        }
    }

    // ── Error handler ─────────────────────────────────────────────────────────

    private handleError(err: unknown, res: Response): void {
        if (err instanceof AppError) {
            res.status(err.statusCode).json({ error: err.message });
        } else {
            res.status(500).json({ error: 'Internal server error' });
        }
    }
}
