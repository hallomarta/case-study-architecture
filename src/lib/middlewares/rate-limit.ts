import { Request, Response, NextFunction } from "express";
import { diContainer } from "../../../inversify.config";
import { RateLimitService } from "../../services/rate-limit";
import { TooManyRequestsError } from "../../common/errors";
import { TYPES } from "../../common/types";

/**
 * Rate limiting middleware for login endpoint
 * Checks if the email in the request body is rate limited
 *
 * @throws TooManyRequestsError if rate limit is exceeded
 */
export const rateLimitLogin = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const email = req.body?.email;

    if (!email || typeof email !== "string") {
      // If email is missing, let the controller handle validation
      next();
      return;
    }

    const rateLimitService = diContainer.get<RateLimitService>(
      TYPES.RateLimitService
    );

    try {
      await rateLimitService.checkRateLimit(email);
      next();
    } catch (error: unknown) {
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
      next(error);
    }
  } catch (error: unknown) {
    next(error);
  }
};
