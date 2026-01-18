import { Request, Response } from "express";
import { inject } from "inversify";
import {
  controller,
  httpPost,
  httpGet,
  httpPut,
  request,
  response,
} from "inversify-express-utils";
import { BaseController } from "../lib/base-controller";
import { UserService } from "../services/user";
import {
  RegisterUserDto,
  UpdateProfileDto,
  LoginDto,
  RefreshTokenDto,
  RequestPasswordResetDto,
  ResetPasswordDto,
} from "../dto/user";
import {
  ValidationError,
  ConflictError,
  UnauthorizedError,
  NotFoundError,
  TooManyRequestsError,
} from "../common/errors";
import { requireAuth, AuthRequest } from "../lib/middlewares/auth";
import { rateLimitLogin } from "../lib/middlewares/rate-limit";
import { validateRequest } from "../lib/middlewares/validate-request";
import { TYPES } from "../common/types";

@controller("/users")
export class UserController extends BaseController {
  constructor(
    @inject(TYPES.UserService)
    private userService: UserService
  ) {
    super();
  }

  /**
   * POST /users/register
   * Register a new user
   */
  @httpPost("/register", validateRequest(RegisterUserDto))
  async register(
    @request() req: Request,
    @response() res: Response
  ): Promise<void> {
    try {
      const userData = req.body as RegisterUserDto;
      const user = await this.userService.register(userData);
      res.status(201).json(user);
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof ConflictError) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  }

  /**
   * POST /users/login
   * Authenticate user and get access and refresh tokens
   */
  @httpPost("/login", validateRequest(LoginDto), rateLimitLogin)
  async login(
    @request() req: Request,
    @response() res: Response
  ): Promise<void> {
    try {
      const loginData = req.body as LoginDto;
      const tokens = await this.userService.authenticate(
        loginData.email,
        loginData.password
      );
      res.status(200).json(tokens);
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof UnauthorizedError) {
        res.status(401).json({ error: error.message });
        return;
      }
      if (error instanceof TooManyRequestsError) {
        const retryAfter = error.retryAfter
          ? Math.ceil(error.retryAfter)
          : undefined;
        res.status(429).json({
          error: error.message,
          ...(retryAfter && { retryAfter }),
        });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  }

  /**
   * POST /users/refresh
   * Refresh access token using refresh token
   */
  @httpPost("/refresh", validateRequest(RefreshTokenDto))
  async refresh(
    @request() req: Request,
    @response() res: Response
  ): Promise<void> {
    try {
      const refreshData = req.body as RefreshTokenDto;
      const tokens = await this.userService.refreshToken(
        refreshData.refreshToken
      );
      res.status(200).json(tokens);
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof UnauthorizedError) {
        res.status(401).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  }

  /**
   * GET /users/profile
   * Get current user profile (protected)
   */
  @httpGet("/profile", requireAuth)
  async getProfile(
    @request() req: AuthRequest,
    @response() res: Response
  ): Promise<void> {
    try {
      // req.user is guaranteed to exist by requireAuth middleware
      const profile = await this.userService.getProfile(req.user.id);
      res.status(200).json(profile);
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof NotFoundError) {
        res.status(404).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  }

  /**
   * PUT /users/profile
   * Update current user profile (protected)
   */
  @httpPut("/profile", requireAuth, validateRequest(UpdateProfileDto))
  async updateProfile(
    @request() req: AuthRequest,
    @response() res: Response
  ): Promise<void> {
    try {
      // req.user is guaranteed to exist by requireAuth middleware
      const updateData = req.body as UpdateProfileDto;
      const updatedProfile = await this.userService.updateProfile(
        req.user.id,
        updateData
      );
      res.status(200).json(updatedProfile);
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof NotFoundError) {
        res.status(404).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  }

  /**
   * POST /users/password-reset/request
   * Request a password reset token
   */
  @httpPost("/password-reset/request", validateRequest(RequestPasswordResetDto))
  async requestPasswordReset(
    @request() req: Request,
    @response() res: Response
  ): Promise<void> {
    try {
      const resetData = req.body as RequestPasswordResetDto;
      await this.userService.requestPasswordReset(resetData.email);
      // Always return success to prevent user enumeration
      res.status(200).json({
        message: "If the email exists, a password reset link has been sent",
      });
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  }

  /**
   * POST /users/password-reset/reset
   * Reset password using a reset token
   */
  @httpPost("/password-reset/reset", validateRequest(ResetPasswordDto))
  async resetPassword(
    @request() req: Request,
    @response() res: Response
  ): Promise<void> {
    try {
      const resetData = req.body as ResetPasswordDto;
      await this.userService.resetPassword(
        resetData.token,
        resetData.newPassword
      );
      res.status(200).json({ message: "Password has been reset successfully" });
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof UnauthorizedError) {
        res.status(401).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: "Internal server error" });
    }
  }
}
