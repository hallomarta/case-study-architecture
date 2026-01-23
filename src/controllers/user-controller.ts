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

@Controller('/users')
export class UserController {
    constructor(@inject(TYPES.UserService) private userService: UserService) {}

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
