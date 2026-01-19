import { Request, Response, NextFunction } from "express";
import { inject } from "inversify";
import { BaseMiddleware } from "inversify-express-utils";
import { TYPES, AuthenticatedRequest, UnauthorizedError } from "../lib";
import { JwtService } from "../services";

export class AuthMiddleware extends BaseMiddleware {
  constructor(@inject(TYPES.JwtService) private jwtService: JwtService) {
    super();
  }

  public handler(req: Request, res: Response, next: NextFunction): void {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader) {
        throw new UnauthorizedError("No authorization header provided");
      }

      const parts = authHeader.split(" ");
      if (parts.length !== 2 || parts[0] !== "Bearer") {
        throw new UnauthorizedError("Invalid authorization header format");
      }

      const token = parts[1];
      const payload = this.jwtService.verifyAccessToken(token);

      (req as AuthenticatedRequest).user = {
        userId: payload.userId,
        email: payload.email,
      };

      next();
    } catch (error) {
      next(error);
    }
  }
}
