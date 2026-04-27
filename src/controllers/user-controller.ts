import { Router, Request, Response } from 'express';

import { UserService } from '../services/user-service';
import { AppError } from '../lib/errors';
import { authMiddleware } from '../middleware/auth-middleware';
import { JwtPayload } from '../middleware/auth-middleware';
import { loginRateLimiter } from '../middleware/rate-limit-middleware';
import { validationMiddleware } from '../middleware/validation-middleware';
import { RegisterUserRequest } from '../dtos/register-user.dto';
import { LoginRequest } from '../dtos/login.dto';
import { UpdateProfileRequest } from '../dtos/update-profile.dto';
import { RefreshTokenRequest } from '../dtos/refresh-token.dto';
import { PasswordResetRequest } from '../dtos/password-reset-request.dto';
import { PasswordResetConfirmRequest } from '../dtos/password-reset-confirm.dto';

// ─── Controller ───────────────────────────────────────────────────────────────

export class UserController {
    public readonly router: Router;

    constructor(private readonly userService: UserService) {
        this.router = Router();
        this.registerRoutes();
    }

    private registerRoutes(): void {
        // Public routes
        this.router.post(
            '/register',
            validationMiddleware(RegisterUserRequest),
            this.register.bind(this),
        );
        this.router.post(
            '/login',
            loginRateLimiter,
            validationMiddleware(LoginRequest),
            this.login.bind(this),
        );
        this.router.post(
            '/refresh-token',
            validationMiddleware(RefreshTokenRequest),
            this.refresh.bind(this),
        );
        this.router.post(
            '/logout',
            validationMiddleware(RefreshTokenRequest),
            this.logout.bind(this),
        );
        this.router.post(
            '/password-reset/request',
            validationMiddleware(PasswordResetRequest),
            this.requestPasswordReset.bind(this),
        );
        this.router.post(
            '/password-reset/confirm',
            validationMiddleware(PasswordResetConfirmRequest),
            this.confirmPasswordReset.bind(this),
        );

        // Protected routes
        this.router.get('/profile', authMiddleware, this.getProfile.bind(this));
        this.router.put(
            '/profile',
            authMiddleware,
            validationMiddleware(UpdateProfileRequest),
            this.updateProfile.bind(this),
        );
    }

    // ── POST /register ────────────────────────────────────────────────────────

    private async register(req: Request, res: Response): Promise<void> {
        try {
            const { email, password, firstName, lastName } = req.body ?? {};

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

            const result = await this.userService.authenticate(email, password);
            res.status(200).json(result);
        } catch (err) {
            this.handleError(err, res);
        }
    }

    // ── POST /refresh-token ───────────────────────────────────────────────────

    private async refresh(req: Request, res: Response): Promise<void> {
        try {
            const { refreshToken } = req.body ?? {};
            const result = await this.userService.refresh(refreshToken);
            res.status(200).json(result);
        } catch (err) {
            this.handleError(err, res);
        }
    }

    // ── POST /logout ──────────────────────────────────────────────────────────

    private async logout(req: Request, res: Response): Promise<void> {
        try {
            const { refreshToken } = req.body ?? {};
            await this.userService.logout(refreshToken);
            res.status(204).send();
        } catch (err) {
            this.handleError(err, res);
        }
    }

    // ── POST /password-reset/request ──────────────────────────────────────────

    private async requestPasswordReset(req: Request, res: Response): Promise<void> {
        try {
            const { email } = req.body ?? {};
            await this.userService.requestPasswordReset(email);
            // Generic success response per requirements
            res.status(202).json({ message: 'If the email exists, a reset link has been sent' });
        } catch (err) {
            this.handleError(err, res);
        }
    }

    // ── POST /password-reset/confirm ──────────────────────────────────────────

    private async confirmPasswordReset(req: Request, res: Response): Promise<void> {
        try {
            const { token, newPassword } = req.body ?? {};
            await this.userService.confirmPasswordReset(token, newPassword);
            res.status(200).json({ message: 'Password has been reset successfully' });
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
            const profile = await this.userService.updateProfile(user.userId, req.body ?? {});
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
