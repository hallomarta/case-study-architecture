import jwt from "jsonwebtoken";
import { inject, injectable } from "inversify";

import { User } from "entities";
import { UserRepository, RefreshTokenRepository } from "../repositories";
import { PasswordManagerService } from "./password-manager-service";
import { BadRequestError, UnauthorizedError, UserDto } from "../lib";
import { TYPES } from "../lib";

function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export interface IUserService {
  register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }): Promise<any>;

  authenticate(
    email: string,
    password: string
  ): Promise<{ accessToken: string; refreshToken: string }>;

  getProfile(userId: string): Promise<any>;

  updateProfile(
    userId: string,
    data: { firstName?: string; lastName?: string }
  ): Promise<any>;

  generateTokens(
    userId: string
  ): Promise<{ accessToken: string; refreshToken: string }>;

  refreshTokens(
    oldToken: string
  ): Promise<{ accessToken: string; refreshToken: string }>;

  revokeRefreshToken(token: string): Promise<void>;
}

@injectable()
export class UserService implements IUserService {
  constructor(
    @inject(TYPES.UserRepository) private users: UserRepository,
    @inject(TYPES.RefreshTokenRepository)
    private refreshTokensRepo: RefreshTokenRepository,
    @inject(TYPES.PasswordManagerService)
    private passwordManager: PasswordManagerService
  ) {}

  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) {
    const existing = await this.users.findByEmail(data.email);
    if (existing) {
      throw new BadRequestError("Email already in use");
    }

    const hashed = await this.passwordManager.toHash(data.password);

    const user = await this.users.create({
      ...data,
      password: hashed,
    });

    return toUserDto(user);
  }

  async authenticate(email: string, password: string) {
    const user = await this.users.findByEmail(email);
    if (!user) throw new BadRequestError("Invalid credentials");

    const valid = await this.passwordManager.compare(user.password, password);
    if (!valid) throw new BadRequestError("Invalid credentials");

    return this.generateTokens(user.id);
  }

  async getProfile(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new BadRequestError("User not found");

    return toUserDto(user);
  }

  async updateProfile(
    userId: string,
    data: { firstName?: string; lastName?: string }
  ) {
    const user = await this.users.update(userId, data);
    if (!user) throw new BadRequestError("User not found");

    return toUserDto(user);
  }

  async generateTokens(userId: string) {
    const accessToken = jwt.sign({ userId }, process.env.JWT_SECRET!, {
      expiresIn: process.env.JWT_EXPIRES_IN || "24h",
    });

    const refreshToken = jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET!, {
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
    });

    await this.refreshTokensRepo.createToken(
      userId,
      refreshToken,
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    );

    return { accessToken, refreshToken };
  }

  async refreshTokens(oldToken: string) {
    const stored = await this.refreshTokensRepo.findByToken(oldToken);
    if (!stored) throw new UnauthorizedError("Invalid refresh token");

    await this.refreshTokensRepo.deleteById(stored.id); // rotation

    return this.generateTokens(stored.user.id);
  }

  async revokeRefreshToken(token: string) {
    await this.refreshTokensRepo.deleteByToken(token);
  }
}
