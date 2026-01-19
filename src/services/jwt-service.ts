import jwt from "jsonwebtoken";
import crypto from "crypto";
import { inject, injectable } from "inversify";
import {
  JwtPayload,
  JwtTypes,
  Logger,
  TokenPair,
  TYPES,
  UnauthorizedError,
} from "../lib";
import ms, { StringValue } from "ms";

export interface JwtService {
  generateAccessToken(userId: string, email: string): string;
  generateRefreshToken(userId: string, email: string): string;
  generateTokenPair(userId: string, email: string): TokenPair;
  verifyAccessToken(token: string): JwtPayload;
  verifyRefreshToken(token: string): JwtPayload;
  getRefreshTokenExpirationDate(): Date;
}

@injectable()
export class JwtServiceImpl implements JwtService {
  private readonly jwtSecret: string;
  private readonly jwtExpiresIn: StringValue;
  private readonly refreshSecret: string;
  private readonly refreshExpiresIn: StringValue;

  constructor(@inject(TYPES.Logger) private logger: Logger) {
    this.jwtSecret = process.env.JWT_SECRET || "default_jwt_secret";
    this.jwtExpiresIn = (process.env.JWT_EXPIRES_IN || "15m") as StringValue;
    this.refreshSecret =
      process.env.JWT_REFRESH_SECRET || "default_refresh_jwt_secret";
    this.refreshExpiresIn = (process.env.JWT_REFRESH_EXPIRES_IN ||
      "7d") as StringValue;
  }

  generateAccessToken(userId: string, email: string) {
    const payload: JwtPayload = {
      userId,
      email,
      type: "access",
    };

    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiresIn,
      jwtid: crypto.randomUUID(),
    });
  }

  generateRefreshToken(userId: string, email: string) {
    const payload: JwtPayload = {
      userId,
      email,
      type: "refresh",
    };

    return jwt.sign(payload, this.refreshSecret, {
      expiresIn: this.refreshExpiresIn,
      jwtid: crypto.randomUUID(),
    });
  }

  generateTokenPair(userId: string, email: string) {
    return {
      accessToken: this.generateAccessToken(userId, email),
      refreshToken: this.generateRefreshToken(userId, email),
    };
  }

  /**
   * Private verify token function to prevent dublication
   * and keep the logic in one place
   */
  private verifyToken(token: string, type: JwtTypes) {
    try {
      const secret = type === "access" ? this.jwtSecret : this.refreshSecret;
      const payload = jwt.verify(token, secret) as JwtPayload;

      if (payload.type !== type) {
        throw new UnauthorizedError("Invalid token type");
      }

      return payload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError("Token has expired");
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new UnauthorizedError("Invalid token");
      }
      if (error instanceof jwt.NotBeforeError) {
        throw new UnauthorizedError("Inactive token");
      }
      throw error;
    }
  }

  verifyAccessToken(token: string) {
    return this.verifyToken(token, "access");
  }

  verifyRefreshToken(token: string) {
    return this.verifyToken(token, "refresh");
  }

  getRefreshTokenExpirationDate() {
    const now = new Date();
    const expiresIn = ms(this.refreshExpiresIn);

    if (typeof expiresIn !== "number" || expiresIn <= 0) {
      this.logger.error(
        `Invalid refreshExpiresIn value: ${this.refreshExpiresIn}`,
      );
      throw new Error("Invalid refresh token expiration configuration");
    }

    return new Date(now.getTime() + expiresIn);
  }
}
