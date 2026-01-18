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
import { DataSource } from "typeorm";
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
    @inject(TYPES.DB)
    dataSource: DataSource,
    @inject(TYPES.UserService)
    private userService: UserService
  ) {
    super(dataSource);
  }

  /**
   * @swagger
   * /users/register:
   *   post:
   *     summary: Register a new user
   *     description: Create a new user account with email, password, and personal information
   *     tags: [Users]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/RegisterUserDto'
   *           example:
   *             email: "user@example.com"
   *             password: "SecurePass123"
   *             firstName: "John"
   *             lastName: "Doe"
   *     responses:
   *       201:
   *         description: User successfully registered
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PublicUserDto'
   *             example:
   *               id: "550e8400-e29b-41d4-a716-446655440000"
   *               email: "user@example.com"
   *               firstName: "John"
   *               lastName: "Doe"
   *               createdAt: "2024-01-15T10:30:00.000Z"
   *               updatedAt: "2024-01-15T10:30:00.000Z"
   *       400:
   *         description: Validation error (invalid email, weak password, missing fields)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Invalid email format"
   *       409:
   *         description: Email already exists
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Email already exists"
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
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
        res.status(400).json({
          error: { message: error.message, code: "ValidationError" },
        });
        return;
      }
      if (error instanceof ConflictError) {
        res.status(409).json({
          error: { message: error.message, code: "ConflictError" },
        });
        return;
      }
      res.status(500).json({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    }
  }

  /**
   * @swagger
   * /users/login:
   *   post:
   *     summary: Authenticate user and get tokens
   *     description: Login with email and password to receive JWT access and refresh tokens. Rate limited to prevent brute force attacks.
   *     tags: [Users]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/LoginDto'
   *           example:
   *             email: "user@example.com"
   *             password: "SecurePass123"
   *     responses:
   *       200:
   *         description: Authentication successful
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/TokenResponseDto'
   *             example:
   *               accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
   *               refreshToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
   *       400:
   *         description: Validation error (invalid email format, missing fields)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Invalid email format"
   *       401:
   *         description: Invalid credentials
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Invalid email or password"
   *       429:
   *         description: Too many login attempts (rate limited)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/RateLimitErrorResponse'
   *             example:
   *               error: "Too many login attempts. Please try again later."
   *               retryAfter: 3600
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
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
        res.status(400).json({
          error: { message: error.message, code: "ValidationError" },
        });
        return;
      }
      if (error instanceof UnauthorizedError) {
        res.status(401).json({
          error: { message: error.message, code: "UnauthorizedError" },
        });
        return;
      }
      if (error instanceof TooManyRequestsError) {
        const retryAfter = error.retryAfter
          ? Math.ceil(error.retryAfter)
          : undefined;
        res.status(429).json({
          error: {
            message: error.message,
            code: "TooManyRequestsError",
            ...(retryAfter && { retryAfter }),
          },
        });
        return;
      }
      res.status(500).json({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    }
  }

  /**
   * @swagger
   * /users/refresh:
   *   post:
   *     summary: Refresh access token
   *     description: Get a new access token using a valid refresh token
   *     tags: [Users]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/RefreshTokenDto'
   *           example:
   *             refreshToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
   *     responses:
   *       200:
   *         description: Token refresh successful
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/TokenResponseDto'
   *             example:
   *               accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
   *               refreshToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
   *       400:
   *         description: Validation error (missing refresh token)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Refresh token is required"
   *       401:
   *         description: Invalid or expired refresh token
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Invalid or expired refresh token"
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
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
        res.status(400).json({
          error: { message: error.message, code: "ValidationError" },
        });
        return;
      }
      if (error instanceof UnauthorizedError) {
        res.status(401).json({
          error: { message: error.message, code: "UnauthorizedError" },
        });
        return;
      }
      res.status(500).json({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    }
  }

  /**
   * @swagger
   * /users/profile:
   *   get:
   *     summary: Get current user profile
   *     description: Retrieve the authenticated user's profile information
   *     tags: [Users]
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: User profile retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PublicUserDto'
   *             example:
   *               id: "550e8400-e29b-41d4-a716-446655440000"
   *               email: "user@example.com"
   *               firstName: "John"
   *               lastName: "Doe"
   *               createdAt: "2024-01-15T10:30:00.000Z"
   *               updatedAt: "2024-01-15T10:30:00.000Z"
   *       401:
   *         description: Unauthorized (missing or invalid token)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Authorization token required"
   *       404:
   *         description: User not found
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "User not found"
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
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
        res.status(400).json({
          error: { message: error.message, code: "ValidationError" },
        });
        return;
      }
      if (error instanceof NotFoundError) {
        res.status(404).json({
          error: { message: error.message, code: "NotFoundError" },
        });
        return;
      }
      res.status(500).json({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    }
  }

  /**
   * @swagger
   * /users/profile:
   *   put:
   *     summary: Update current user profile
   *     description: Update the authenticated user's profile (firstName and/or lastName)
   *     tags: [Users]
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/UpdateProfileDto'
   *           example:
   *             firstName: "Jane"
   *             lastName: "Smith"
   *     responses:
   *       200:
   *         description: Profile updated successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PublicUserDto'
   *             example:
   *               id: "550e8400-e29b-41d4-a716-446655440000"
   *               email: "user@example.com"
   *               firstName: "Jane"
   *               lastName: "Smith"
   *               createdAt: "2024-01-15T10:30:00.000Z"
   *               updatedAt: "2024-01-15T11:45:00.000Z"
   *       400:
   *         description: Validation error (invalid format, missing fields)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "First name must be between 1 and 100 characters"
   *       401:
   *         description: Unauthorized (missing or invalid token)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Authorization token required"
   *       404:
   *         description: User not found
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "User not found"
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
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
        res.status(400).json({
          error: { message: error.message, code: "ValidationError" },
        });
        return;
      }
      if (error instanceof NotFoundError) {
        res.status(404).json({
          error: { message: error.message, code: "NotFoundError" },
        });
        return;
      }
      res.status(500).json({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    }
  }

  /**
   * @swagger
   * /users/password-reset/request:
   *   post:
   *     summary: Request password reset
   *     description: Request a password reset token. Always returns success to prevent user enumeration attacks.
   *     tags: [Users]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/RequestPasswordResetDto'
   *           example:
   *             email: "user@example.com"
   *     responses:
   *       200:
   *         description: Password reset request processed (always returns success)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/SuccessMessageResponse'
   *             example:
   *               message: "If the email exists, a password reset link has been sent"
   *       400:
   *         description: Validation error (invalid email format)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Invalid email format"
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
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
        res.status(400).json({
          error: { message: error.message, code: "ValidationError" },
        });
        return;
      }
      res.status(500).json({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    }
  }

  /**
   * @swagger
   * /users/password-reset/reset:
   *   post:
   *     summary: Reset password with token
   *     description: Reset user password using a valid password reset token
   *     tags: [Users]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/ResetPasswordDto'
   *           example:
   *             token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
   *             newPassword: "NewSecurePass123"
   *     responses:
   *       200:
   *         description: Password reset successful
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/SuccessMessageResponse'
   *             example:
   *               message: "Password has been reset successfully"
   *       400:
   *         description: Validation error (weak password, missing fields)
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number"
   *       401:
   *         description: Invalid, expired, or already-used token
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               error: "Reset token expired"
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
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
        res.status(400).json({
          error: { message: error.message, code: "ValidationError" },
        });
        return;
      }
      if (error instanceof UnauthorizedError) {
        res.status(401).json({
          error: { message: error.message, code: "UnauthorizedError" },
        });
        return;
      }
      res.status(500).json({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    }
  }
}
