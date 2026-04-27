import { Router, Request, Response } from 'express';

import { UserService } from '../services/user-service';
import { AppError } from '../lib/errors';
import { authMiddleware } from '../middleware/auth-middleware';
import { JwtPayload } from '../middleware/auth-middleware';
import {
    loginRateLimiter,
    passwordResetRateLimiter,
} from '../middleware/rate-limit-middleware';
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
            this.register.bind(this)
        );
        this.router.post(
            '/login',
            loginRateLimiter,
            validationMiddleware(LoginRequest),
            this.login.bind(this)
        );
        this.router.post(
            '/refresh-token',
            validationMiddleware(RefreshTokenRequest),
            this.refresh.bind(this)
        );
        this.router.post(
            '/logout',
            validationMiddleware(RefreshTokenRequest),
            this.logout.bind(this)
        );
        this.router.post(
            '/password-reset/request',
            passwordResetRateLimiter,
            validationMiddleware(PasswordResetRequest),
            this.requestPasswordReset.bind(this)
        );
        this.router.post(
            '/password-reset/confirm',
            validationMiddleware(PasswordResetConfirmRequest),
            this.confirmPasswordReset.bind(this)
        );

        // Protected routes
        this.router.get('/profile', authMiddleware, this.getProfile.bind(this));
        this.router.put(
            '/profile',
            authMiddleware,
            validationMiddleware(UpdateProfileRequest),
            this.updateProfile.bind(this)
        );
    }

    // ── POST /register ────────────────────────────────────────────────────────

    /**
     * @openapi
     * /users/register:
     *   post:
     *     tags:
     *       - Users
     *     summary: Register a new user
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/RegisterUserRequest'
     *     responses:
     *       201:
     *         description: User created successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/UserProfile'
     *       400:
     *         description: Bad request
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       409:
     *         description: User already exists
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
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

    /**
     * @openapi
     * /users/login:
     *   post:
     *     tags:
     *       - Users
     *     summary: Authenticate user and return tokens
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/LoginRequest'
     *     responses:
     *       200:
     *         description: Login successful
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/AuthResponse'
     *       401:
     *         description: Invalid credentials
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       429:
     *         description: Too many login attempts
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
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

    /**
     * @openapi
     * /users/refresh-token:
     *   post:
     *     tags:
     *       - Users
     *     summary: Refresh access token
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/RefreshTokenRequest'
     *     responses:
     *       200:
     *         description: Token refreshed successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/AuthResponse'
     *       401:
     *         description: Invalid or expired refresh token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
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

    /**
     * @openapi
     * /users/logout:
     *   post:
     *     tags:
     *       - Users
     *     summary: Logout user by revoking refresh token
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/RefreshTokenRequest'
     *     responses:
     *       204:
     *         description: Logout successful
     */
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

    /**
     * @openapi
     * /users/password-reset/request:
     *   post:
     *     tags:
     *       - Users
     *     summary: Request a password reset email
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/PasswordResetRequest'
     *     responses:
     *       202:
     *         description: Request accepted
     */
    private async requestPasswordReset(
        req: Request,
        res: Response
    ): Promise<void> {
        try {
            const { email } = req.body ?? {};
            await this.userService.requestPasswordReset(email);
            // Generic success response per requirements
            res.status(202).json({
                message: 'If the email exists, a reset link has been sent',
            });
        } catch (err) {
            this.handleError(err, res);
        }
    }

    // ── POST /password-reset/confirm ──────────────────────────────────────────

    /**
     * @openapi
     * /users/password-reset/confirm:
     *   post:
     *     tags:
     *       - Users
     *     summary: Confirm password reset with token
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/PasswordResetConfirmRequest'
     *     responses:
     *       200:
     *         description: Password reset successful
     *       400:
     *         description: Invalid or expired token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    private async confirmPasswordReset(
        req: Request,
        res: Response
    ): Promise<void> {
        try {
            const { token, newPassword } = req.body ?? {};
            await this.userService.confirmPasswordReset(token, newPassword);
            res.status(200).json({
                message: 'Password has been reset successfully',
            });
        } catch (err) {
            this.handleError(err, res);
        }
    }

    // ── GET /profile ──────────────────────────────────────────────────────────

    /**
     * @openapi
     * /users/profile:
     *   get:
     *     tags:
     *       - Users
     *     summary: Get current user profile
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: User profile retrieved successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/UserProfile'
     *       401:
     *         description: Unauthorized
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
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
    /**
     * @openapi
     * /users/profile:
     *   put:
     *     tags:
     *       - Users
     *     summary: Update current user profile
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/UpdateProfileRequest'
     *     responses:
     *       200:
     *         description: User profile updated successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/UserProfile'
     *       401:
     *         description: Unauthorized
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       400:
     *         description: Bad request
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    private async updateProfile(req: Request, res: Response): Promise<void> {
        try {
            const user = res.locals.user as JwtPayload;
            const profile = await this.userService.updateProfile(
                user.userId,
                req.body ?? {}
            );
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
