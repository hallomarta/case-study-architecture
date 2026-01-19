import { injectable, inject } from "inversify";
import { UserRepository, RefreshTokenRepository } from "../repositories";
import { PasswordManagerService, JwtService } from "../services";
import { User } from "../entities";
import {
  RegisterUserDto,
  UserResponseDto,
  AuthResponseDto,
  UpdateProfileDto,
  Logger,
  TYPES,
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from "../lib";

export interface UserService {
  register(userData: RegisterUserDto): Promise<AuthResponseDto>;
  authenticate(email: string, password: string): Promise<AuthResponseDto>;
  refreshToken(refreshToken: string): Promise<AuthResponseDto>;
  getProfile(userId: string): Promise<UserResponseDto>;
  updateProfile(
    userId: string,
    data: UpdateProfileDto,
  ): Promise<UserResponseDto>;
  logout(refreshToken: string): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  resetPassword(token: string, newPassword: string): Promise<void>;
}

@injectable()
export class UserServiceImpl implements UserService {
  constructor(
    @inject(TYPES.UserRepository) private userRepository: UserRepository,
    @inject(TYPES.RefreshTokenRepository)
    private refreshTokenRepository: RefreshTokenRepository,
    @inject(TYPES.PasswordManagerService)
    private passwordManager: PasswordManagerService,
    @inject(TYPES.JwtService) private jwtService: JwtService,
    @inject(TYPES.Logger) private logger: Logger,
  ) {}

  async register(userData: RegisterUserDto) {
    this.logger.info("Registering new user", { email: userData.email });

    const existingUser = await this.userRepository.findByEmail(userData.email);
    if (existingUser) {
      this.logger.warn("Registration failed: email already exists", {
        email: userData.email,
      });
      throw new ConflictError("Email already registered");
    }

    const hashedPassword = await this.passwordManager.toHash(userData.password);

    const user = await this.userRepository.create({
      email: userData.email,
      password: hashedPassword,
      firstName: userData.firstName,
      lastName: userData.lastName,
    });

    this.logger.info("User registered successfully", {
      userId: user.id,
      email: user.email,
    });

    const tokens = this.jwtService.generateTokenPair(user.id, user.email);

    await this.refreshTokenRepository.create({
      token: tokens.refreshToken,
      userId: user.id,
      expiresAt: this.jwtService.getRefreshTokenExpirationDate(),
    });

    return {
      user: this.mapToUserResponse(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async authenticate(email: string, password: string) {
    this.logger.info("Authenticating user", { email });

    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      this.logger.warn("Authentication failed: user not found", { email });
      throw new UnauthorizedError("Invalid credentials");
    }

    const isPasswordValid = await this.passwordManager.compare(
      user.password,
      password,
    );
    if (!isPasswordValid) {
      this.logger.warn("Authentication failed: invalid password", { email });
      throw new UnauthorizedError("Invalid credentials");
    }

    this.logger.info("User authenticated successfully", {
      userId: user.id,
      email: user.email,
    });

    const tokens = this.jwtService.generateTokenPair(user.id, user.email);

    await this.refreshTokenRepository.create({
      token: tokens.refreshToken,
      userId: user.id,
      expiresAt: this.jwtService.getRefreshTokenExpirationDate(),
    });

    return {
      user: this.mapToUserResponse(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async refreshToken(refreshToken: string) {
    this.logger.info("Refreshing token");

    const payload = this.jwtService.verifyRefreshToken(refreshToken);

    const storedToken = await this.refreshTokenRepository.findByToken(
      refreshToken,
    );
    if (!storedToken) {
      this.logger.warn("Refresh failed: token not found");
      throw new UnauthorizedError("Invalid refresh token");
    }

    if (storedToken.revoked) {
      this.logger.warn("Refresh failed: token revoked", {
        userId: storedToken.userId,
      });
      throw new UnauthorizedError("Refresh token has been revoked");
    }

    if (storedToken.expiresAt < new Date()) {
      this.logger.warn("Refresh failed: token expired", {
        userId: storedToken.userId,
      });
      throw new UnauthorizedError("Refresh token has expired");
    }

    const user = await this.userRepository.findById(payload.userId);
    if (!user) {
      this.logger.warn("Refresh failed: user not found", {
        userId: payload.userId,
      });
      throw new UnauthorizedError("User not found");
    }

    await this.refreshTokenRepository.revokeToken(refreshToken);

    const tokens = this.jwtService.generateTokenPair(user.id, user.email);

    await this.refreshTokenRepository.create({
      token: tokens.refreshToken,
      userId: user.id,
      expiresAt: this.jwtService.getRefreshTokenExpirationDate(),
    });

    this.logger.info("Token refreshed successfully", { userId: user.id });

    return {
      user: this.mapToUserResponse(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async getProfile(userId: string) {
    this.logger.info("Getting user profile", { userId });

    const user = await this.userRepository.findById(userId);
    if (!user) {
      this.logger.warn("Profile retrieval failed: user not found", { userId });
      throw new NotFoundError("User not found");
    }

    return this.mapToUserResponse(user);
  }

  async updateProfile(userId: string, data: UpdateProfileDto) {
    this.logger.info("Updating user profile", {
      userId,
      updates: Object.keys(data),
    });

    const user = await this.userRepository.findById(userId);
    if (!user) {
      this.logger.warn("Profile update failed: user not found", { userId });
      throw new NotFoundError("User not found");
    }

    const updatedUser = await this.userRepository.update(userId, data);
    if (!updatedUser) {
      throw new NotFoundError("User not found");
    }

    this.logger.info("User profile updated successfully", { userId });

    return this.mapToUserResponse(updatedUser);
  }

  async logout(refreshToken: string) {
    this.logger.info("Logging out user");
    await this.refreshTokenRepository.revokeToken(refreshToken);
    this.logger.info("User logged out successfully");
  }

  async requestPasswordReset(email: string): Promise<void> {
    this.logger.info("Password reset requested", { email });

    // TODO: Check if user exist using email (do not reveal if email exist)
    // TODO: Generate reset token and store it with expiration
    // TODO: Send email with reset link
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    this.logger.info("Attempting to reset password");

    // TODO: Verify reset token exists and is not expired
    // TODO: Get user associated with token
    // TODO: Update user with hashed password
    // TODO: revode reset token and revoke refresh tokens of the user
  }

  private mapToUserResponse(user: User): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
