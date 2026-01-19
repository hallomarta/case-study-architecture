import { Request } from "express";

export const TYPES = {
  DB: Symbol.for("DB"),
  //   producer: Symbol.for("producer"),
  Logger: Symbol.for("Logger"),

  // Services
  ExampleService: Symbol.for("ExampleService"),
  UserService: Symbol.for("UserService"),
  PasswordManagerService: Symbol.for("PasswordManagerService"),
  JwtService: Symbol.for("JwtService"),

  // Repositories
  UserRepository: Symbol.for("UserRepository"),
  RefreshTokenRepository: Symbol.for("RefreshTokenRepository"),
};

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
  };
}

export type JwtTypes = "access" | "refresh";

export interface JwtPayload {
  userId: string;
  email: string;
  type: JwtTypes;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}
