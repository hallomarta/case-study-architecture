import { Request, Response, NextFunction } from "express";
import * as jwt from "jsonwebtoken";
import { UnauthorizedError } from "../../common/errors";
import { getRequiredEnvVar } from "../../common/types";
import { JwtPayload } from "../../common/types/jwt-payload";

/**
 * Extended Express Request type with authenticated user information
 */
export interface AuthRequest extends Request {
  user: {
    id: string;
    email: string;
  };
}

/**
 * JWT Authentication Middleware
 * Validates JWT token from Authorization header and attaches user info to request
 *
 * @throws UnauthorizedError if token is missing, invalid, or expired
 */
export const requireAuth = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError("Authorization token required");
  }

  const token = authHeader.substring(7).trim(); // Remove 'Bearer ' prefix and trim

  if (!token) {
    throw new UnauthorizedError("Authorization token required");
  }

  const jwtSecret = getRequiredEnvVar("JWT_SECRET");

  try {
    const decoded = jwt.verify(token, jwtSecret, {
      algorithms: ["HS256"],
    }) as JwtPayload;

    // Validate decoded payload structure
    if (!decoded.userId || !decoded.email) {
      throw new UnauthorizedError("Invalid token payload");
    }

    // Attach user info to request, mapping userId to id for consistency with entity
    req.user = {
      id: decoded.userId,
      email: decoded.email,
    };

    next();
  } catch (error: unknown) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError("Token expired");
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new UnauthorizedError("Invalid token");
    }
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError("Authentication failed");
  }
};
