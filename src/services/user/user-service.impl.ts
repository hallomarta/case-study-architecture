import { injectable, inject } from "inversify";
import * as jwt from "jsonwebtoken";
import { User } from "../../entities/user";
import { UserRepository } from "../../repositories/user/user-repository.interface";
import { RefreshTokenRepository } from "../../repositories/refresh-token";
import { CreateUserDto, UpdateUserDto } from "../../dto/user";
import { PasswordManagerService } from "../password-manager";
import { RateLimitService } from "../rate-limit";
import { UserService } from "./user-service.interface";
import {
  RegisterUserDto,
  UpdateProfileDto,
  PublicUserDto,
  TokenResponseDto,
} from "../../dto/user";
import {
  ValidationError,
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from "../../common/errors";
import { EmailValidator, PasswordValidator } from "../../lib/validators";
import { TYPES, getRequiredEnvVar, getEnvVar } from "../../common/types";
import { JwtPayload } from "../../common/types/jwt-payload";

@injectable()
export class UserServiceImpl implements UserService {
  constructor(
    @inject(TYPES.UserRepository)
    private userRepository: UserRepository,
    @inject(TYPES.PasswordManagerService)
    private passwordManagerService: PasswordManagerService,
    @inject(TYPES.RefreshTokenRepository)
    private refreshTokenRepository: RefreshTokenRepository,
    @inject(TYPES.RateLimitService)
    private rateLimitService: RateLimitService
  ) {}

  /**
   * Converts User entity to PublicUserDto, excluding password
   */
  private toPublicUser(user: User): PublicUserDto {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  /**
   * Registers a new user
   * @param userData - User registration data
   * @returns Public user data without password
   * @throws ValidationError if validation fails
   * @throws ConflictError if email already exists
   */
  async register(userData: RegisterUserDto): Promise<PublicUserDto> {
    // Normalize and validate required fields
    const normalizedEmail = userData.email?.trim() || "";
    const normalizedPassword = userData.password?.trim() || "";
    const normalizedFirstName = userData.firstName?.trim() || "";
    const normalizedLastName = userData.lastName?.trim() || "";

    if (normalizedEmail.length === 0) {
      throw new ValidationError("Email is required");
    }
    if (normalizedPassword.length === 0) {
      throw new ValidationError("Password is required");
    }
    if (normalizedFirstName.length === 0) {
      throw new ValidationError("First name is required");
    }
    if (normalizedLastName.length === 0) {
      throw new ValidationError("Last name is required");
    }

    // Validate email format (after trimming)
    if (!EmailValidator.validate(normalizedEmail)) {
      throw new ValidationError("Invalid email format");
    }

    // Validate password policy
    if (!PasswordValidator.validate(normalizedPassword)) {
      throw new ValidationError(PasswordValidator.getErrorMessage());
    }

    // Check email uniqueness
    const emailLowercase = normalizedEmail.toLowerCase();
    const existingUser = await this.userRepository.findByEmail(emailLowercase);
    if (existingUser) {
      throw new ConflictError(
        `User with email ${normalizedEmail} already exists`
      );
    }

    // Hash password
    const hashedPassword = await this.passwordManagerService.toHash(
      normalizedPassword
    );

    // Create user
    const createUserDto: CreateUserDto = {
      email: emailLowercase,
      password: hashedPassword,
      firstName: normalizedFirstName,
      lastName: normalizedLastName,
    };

    const user = await this.userRepository.create(createUserDto);

    // Return public user data
    return this.toPublicUser(user);
  }

  /**
   * Authenticates a user and returns access and refresh tokens
   * @param email - User email
   * @param password - User password
   * @returns Object containing accessToken and refreshToken
   * @throws ValidationError if email or password is missing
   * @throws UnauthorizedError if credentials are invalid
   */
  async authenticate(
    email: string,
    password: string
  ): Promise<TokenResponseDto> {
    // Validate inputs
    if (!email || email.trim().length === 0) {
      throw new ValidationError("Email is required");
    }
    if (!password || password.trim().length === 0) {
      throw new ValidationError("Password is required");
    }

    // Find user by email
    const user = await this.userRepository.findByEmail(
      email.trim().toLowerCase()
    );

    // Always perform password comparison to prevent timing attacks
    // If user not found, use a dummy hash comparison
    let isValid = false;
    if (user) {
      isValid = await this.passwordManagerService.compare(
        user.password,
        password
      );
    } else {
      // Perform dummy comparison to prevent timing attacks
      // Format: 64 hex chars (32 bytes salt) : 128 hex chars (64 bytes hash)
      const dummySalt = "0".repeat(64);
      const dummyHash = "0".repeat(128);
      const dummyPasswordHash = `${dummySalt}:${dummyHash}`;
      await this.passwordManagerService.compare(dummyPasswordHash, password);
    }

    if (!user || !isValid) {
      // Record failed attempt (even if user doesn't exist to prevent enumeration)
      const identifier = email.trim().toLowerCase();
      await this.rateLimitService.recordFailedAttempt(identifier);
      throw new UnauthorizedError("Invalid credentials");
    }

    // Record successful attempt and reset rate limit
    const identifier = email.trim().toLowerCase();
    await this.rateLimitService.recordSuccessfulAttempt(identifier);

    // Generate access token
    const jwtSecret = getRequiredEnvVar("JWT_SECRET");
    const jwtExpiresIn = getEnvVar("JWT_EXPIRES_IN") || "24h";

    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
    };

    const accessToken = jwt.sign(payload, jwtSecret, {
      expiresIn: jwtExpiresIn,
    } as jwt.SignOptions);

    // Generate refresh token
    const refreshSecret = getRequiredEnvVar("JWT_REFRESH_SECRET");
    const refreshExpiresIn = getEnvVar("JWT_REFRESH_EXPIRES_IN") || "7d";

    const refreshToken = jwt.sign(payload, refreshSecret, {
      expiresIn: refreshExpiresIn,
    } as jwt.SignOptions);

    // Revoke old refresh tokens for this user
    await this.refreshTokenRepository.deleteByUserId(user.id);

    // Hash refresh token before storing
    const hashedRefreshToken = await this.passwordManagerService.toHash(
      refreshToken
    );

    // Calculate expiration date
    const expiresAt = new Date();
    const expiresInMs = this.parseExpiresIn(refreshExpiresIn);
    expiresAt.setTime(expiresAt.getTime() + expiresInMs);

    // Store refresh token in database
    await this.refreshTokenRepository.create({
      token: hashedRefreshToken,
      userId: user.id,
      expiresAt,
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  /**
   * Refreshes access token using a valid refresh token
   * @param refreshToken - The refresh token string
   * @returns Object containing new accessToken and same refreshToken
   * @throws ValidationError if refreshToken is missing
   * @throws UnauthorizedError if refresh token is invalid, expired, or not found
   */
  async refreshToken(refreshToken: string): Promise<TokenResponseDto> {
    // Validate input
    if (!refreshToken || refreshToken.trim().length === 0) {
      throw new ValidationError("Refresh token is required");
    }

    const refreshSecret = getRequiredEnvVar("JWT_REFRESH_SECRET");

    // Verify and decode refresh token
    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(refreshToken, refreshSecret, {
        algorithms: ["HS256"],
      }) as JwtPayload;
    } catch (error: unknown) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError("Refresh token expired");
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new UnauthorizedError("Invalid refresh token");
      }
      throw new UnauthorizedError("Failed to verify refresh token");
    }

    // Validate decoded payload structure
    if (!decoded.userId || !decoded.email) {
      throw new UnauthorizedError("Invalid refresh token payload");
    }

    // Find refresh token for this user in database
    const storedToken = await this.refreshTokenRepository.findByUserId(
      decoded.userId
    );

    if (!storedToken) {
      throw new UnauthorizedError("Refresh token not found");
    }

    // Check database expiry first (cheap check before expensive hash comparison)
    if (storedToken.expiresAt < new Date()) {
      // Clean up expired token
      await this.refreshTokenRepository.delete(storedToken.id);
      throw new UnauthorizedError("Refresh token expired");
    }

    // Verify the incoming refresh token matches the stored hash (timing-safe comparison)
    const isValid = await this.passwordManagerService.compare(
      storedToken.token,
      refreshToken
    );

    if (!isValid) {
      throw new UnauthorizedError("Invalid refresh token");
    }

    // Defensive check: verify the token belongs to the user from the JWT payload
    // (redundant since we found by userId, but provides extra security)
    if (storedToken.userId !== decoded.userId) {
      throw new UnauthorizedError("Refresh token mismatch");
    }

    // Get user to generate new access token
    const user = await this.userRepository.findById(decoded.userId);
    if (!user) {
      throw new UnauthorizedError("User not found");
    }

    // Generate new access token
    const jwtSecret = getRequiredEnvVar("JWT_SECRET");
    const jwtExpiresIn = getEnvVar("JWT_EXPIRES_IN") || "24h";

    const newPayload: JwtPayload = {
      userId: user.id,
      email: user.email,
    };

    const accessToken = jwt.sign(newPayload, jwtSecret, {
      expiresIn: jwtExpiresIn,
    } as jwt.SignOptions);

    // Return new access token and same refresh token (no rotation)
    return {
      accessToken,
      refreshToken,
    };
  }

  /**
   * Parses expiresIn string (e.g., "7d", "24h") to milliseconds
   * @param expiresIn - Expiration string
   * @returns Milliseconds
   */
  private parseExpiresIn(expiresIn: string): number {
    const match = expiresIn.match(/^(\d+)([smhd])$/);
    if (!match) {
      // Default to 7 days if format is invalid
      return 7 * 24 * 60 * 60 * 1000;
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case "s":
        return value * 1000;
      case "m":
        return value * 60 * 1000;
      case "h":
        return value * 60 * 60 * 1000;
      case "d":
        return value * 24 * 60 * 60 * 1000;
      default:
        return 7 * 24 * 60 * 60 * 1000;
    }
  }

  /**
   * Gets user profile by ID
   * @param userId - User UUID
   * @returns Public user data without password
   * @throws ValidationError if userId is missing
   * @throws NotFoundError if user is not found
   */
  async getProfile(userId: string): Promise<PublicUserDto> {
    // Validate userId
    if (!userId || userId.trim().length === 0) {
      throw new ValidationError("User ID is required");
    }

    // Find user
    const user = await this.userRepository.findById(userId.trim());

    if (!user) {
      throw new NotFoundError(`User with id ${userId} not found`);
    }

    // Return public user data
    return this.toPublicUser(user);
  }

  /**
   * Updates user profile
   * @param userId - User UUID
   * @param data - Update data (firstName and/or lastName)
   * @returns Public user data without password
   * @throws ValidationError if userId is missing or data is invalid
   * @throws NotFoundError if user is not found
   */
  async updateProfile(
    userId: string,
    data: UpdateProfileDto
  ): Promise<PublicUserDto> {
    // Validate userId
    if (!userId || userId.trim().length === 0) {
      throw new ValidationError("User ID is required");
    }

    // Validate at least one field is provided
    if (
      (!data.firstName || data.firstName.trim().length === 0) &&
      (!data.lastName || data.lastName.trim().length === 0)
    ) {
      throw new ValidationError(
        "At least one field (firstName or lastName) must be provided"
      );
    }

    // Check if user exists
    const existingUser = await this.userRepository.findById(userId.trim());
    if (!existingUser) {
      throw new NotFoundError(`User with id ${userId} not found`);
    }

    // Prepare update data (only firstName and lastName allowed)
    const updateData: UpdateUserDto = {};

    if (data.firstName && data.firstName.trim().length > 0) {
      updateData.firstName = data.firstName.trim();
    }

    if (data.lastName && data.lastName.trim().length > 0) {
      updateData.lastName = data.lastName.trim();
    }

    // Update user
    const user = await this.userRepository.update(userId.trim(), updateData);

    // Return public user data
    return this.toPublicUser(user);
  }
}
