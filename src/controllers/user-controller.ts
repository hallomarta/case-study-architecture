import {
    Body,
    Controller,
    Get,
    Post,
    Put,
    Request as Req,
    Response,
} from '@inversifyjs/http-core';
import type { Response as ExpressResponse, Request } from 'express';
import { inject } from 'inversify';
import { UnauthorizedError, ValidationError } from '../lib/errors';
import { TYPES } from '../lib/types';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
    changePasswordSchema,
    forgotPasswordSchema,
    loginUserSchema,
    refreshTokenSchema,
    registerUserSchema,
    resetPasswordSchema,
    updateProfileSchema,
} from '../schemas/user.schema';
import type { UserService } from '../services/user-service';

/**
 * @swagger
 * tags:
 *   - name: Authentication
 *     description: User authentication and session management
 *   - name: Profile
 *     description: User profile management
 *   - name: Password
 *     description: Password management and reset
 */
@Controller('/users')
export class UserController {
    constructor(@inject(TYPES.UserService) private userService: UserService) {}

    /**
     * @swagger
     * /users/register:
     *   post:
     *     summary: Register a new user
     *     tags: [Authentication]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/RegisterUser'
     *     responses:
     *       201:
     *         description: User registered successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/User'
     *       400:
     *         description: Validation error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationError'
     *       409:
     *         description: Email already exists
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     */
    @Post('/register')
    async register(
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        const result = registerUserSchema.safeParse(body);
        if (!result.success) {
            throw new ValidationError(result.error);
        }

        const user = await this.userService.register(result.data);
        return res.status(201).json(user);
    }

    /**
     * @swagger
     * /users/login:
     *   post:
     *     summary: Authenticate user and get tokens
     *     tags: [Authentication]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/LoginUser'
     *     responses:
     *       200:
     *         description: Login successful
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/AuthResponse'
     *       400:
     *         description: Validation error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationError'
     *       401:
     *         description: Invalid credentials
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     *       429:
     *         description: Too many login attempts
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     */
    @Post('/login')
    async login(
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        const result = loginUserSchema.safeParse(body);
        if (!result.success) {
            throw new ValidationError(result.error);
        }

        const authResult = await this.userService.authenticate(result.data);
        return res.status(200).json(authResult);
    }

    /**
     * @swagger
     * /users/refresh:
     *   post:
     *     summary: Refresh access token using refresh token
     *     tags: [Authentication]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/RefreshToken'
     *     responses:
     *       200:
     *         description: Tokens refreshed successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/AuthResponse'
     *       400:
     *         description: Validation error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationError'
     *       401:
     *         description: Invalid or expired refresh token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     */
    @Post('/refresh')
    async refresh(
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        const result = refreshTokenSchema.safeParse(body);
        if (!result.success) {
            throw new ValidationError(result.error);
        }

        const authResult = await this.userService.refreshTokens(
            result.data.refreshToken
        );
        return res.status(200).json(authResult);
    }

    /**
     * @swagger
     * /users/logout:
     *   post:
     *     summary: Logout and invalidate refresh token
     *     tags: [Authentication]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/RefreshToken'
     *     responses:
     *       200:
     *         description: Logged out successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Message'
     *       400:
     *         description: Validation error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationError'
     */
    @Post('/logout')
    async logout(
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        const result = refreshTokenSchema.safeParse(body);
        if (!result.success) {
            throw new ValidationError(result.error);
        }

        await this.userService.logout(result.data.refreshToken);
        return res.status(200).json({ message: 'Logged out successfully' });
    }

    /**
     * @swagger
     * /users/logout-all:
     *   post:
     *     summary: Logout from all devices
     *     description: Invalidates all refresh tokens for the authenticated user
     *     tags: [Authentication]
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: Logged out from all devices
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Message'
     *       401:
     *         description: Unauthorized - invalid or missing token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     */
    @Post('/logout-all')
    async logoutAll(
        @Req() req: Request,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        const authenticatedReq = req as AuthenticatedRequest;
        const userId = authenticatedReq.user?.userId;

        if (!userId) {
            throw new UnauthorizedError();
        }

        await this.userService.logoutAll(userId);
        return res
            .status(200)
            .json({ message: 'Logged out from all devices successfully' });
    }

    /**
     * @swagger
     * /users/profile:
     *   get:
     *     summary: Get current user profile
     *     tags: [Profile]
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: User profile
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/User'
     *       401:
     *         description: Unauthorized - invalid or missing token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     *       404:
     *         description: User not found
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     */
    @Get('/profile')
    async getProfile(
        @Req() req: Request,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        const authenticatedReq = req as AuthenticatedRequest;
        const userId = authenticatedReq.user?.userId;

        if (!userId) {
            throw new UnauthorizedError();
        }

        const user = await this.userService.getProfile(userId);
        return res.status(200).json(user);
    }

    /**
     * @swagger
     * /users/profile:
     *   put:
     *     summary: Update current user profile
     *     tags: [Profile]
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/UpdateProfile'
     *     responses:
     *       200:
     *         description: Profile updated successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/User'
     *       400:
     *         description: Validation error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationError'
     *       401:
     *         description: Unauthorized - invalid or missing token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     *       404:
     *         description: User not found
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     */
    @Put('/profile')
    async updateProfile(
        @Req() req: Request,
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        const authenticatedReq = req as AuthenticatedRequest;
        const userId = authenticatedReq.user?.userId;

        if (!userId) {
            throw new UnauthorizedError();
        }

        const result = updateProfileSchema.safeParse(body);
        if (!result.success) {
            throw new ValidationError(result.error);
        }

        const user = await this.userService.updateProfile(userId, result.data);
        return res.status(200).json(user);
    }

    /**
     * @swagger
     * /users/forgot-password:
     *   post:
     *     summary: Request password reset
     *     description: Sends a password reset email if the email exists. Always returns success to prevent email enumeration.
     *     tags: [Password]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/ForgotPassword'
     *     responses:
     *       200:
     *         description: Password reset email sent (if email exists)
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Message'
     *       400:
     *         description: Validation error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationError'
     *       429:
     *         description: Too many requests
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     */
    @Post('/forgot-password')
    async forgotPassword(
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        const result = forgotPasswordSchema.safeParse(body);
        if (!result.success) {
            throw new ValidationError(result.error);
        }

        await this.userService.requestPasswordReset(result.data.email);

        // Always return success to prevent email enumeration
        return res.status(200).json({
            message: 'If the email exists, a password reset link will be sent',
        });
    }

    /**
     * @swagger
     * /users/reset-password:
     *   post:
     *     summary: Reset password with token
     *     description: Reset password using the token received via email
     *     tags: [Password]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/ResetPassword'
     *     responses:
     *       200:
     *         description: Password reset successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Message'
     *       400:
     *         description: Invalid or expired reset token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     *       429:
     *         description: Too many requests
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     */
    @Post('/reset-password')
    async resetPassword(
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        const result = resetPasswordSchema.safeParse(body);
        if (!result.success) {
            throw new ValidationError(result.error);
        }

        await this.userService.resetPassword(result.data);
        return res.status(200).json({
            message: 'Password has been reset successfully',
        });
    }

    /**
     * @swagger
     * /users/change-password:
     *   put:
     *     summary: Change password for authenticated user
     *     description: Change password by providing current password. Invalidates all refresh tokens.
     *     tags: [Password]
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/ChangePassword'
     *     responses:
     *       200:
     *         description: Password changed successfully
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Message'
     *       400:
     *         description: Validation error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationError'
     *       401:
     *         description: Unauthorized or wrong current password
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Error'
     */
    @Put('/change-password')
    async changePassword(
        @Req() req: Request,
        @Body() body: unknown,
        @Response() res: ExpressResponse
    ): Promise<ExpressResponse> {
        const authenticatedReq = req as AuthenticatedRequest;
        const userId = authenticatedReq.user?.userId;

        if (!userId) {
            throw new UnauthorizedError();
        }

        const result = changePasswordSchema.safeParse(body);
        if (!result.success) {
            throw new ValidationError(result.error);
        }

        await this.userService.changePassword(userId, result.data);
        return res.status(200).json({
            message: 'Password changed successfully',
        });
    }
}
