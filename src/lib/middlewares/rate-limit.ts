import { Request, Response, NextFunction } from "express";
import { diContainer } from "../../../inversify.config";
import { RateLimitService } from "../../services/rate-limit";
import { TooManyRequestsError } from "../../common/errors";
import { TYPES } from "../../common/types";
import { RateLimitErrorResponse } from "../../common/types/error-response.types";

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
      return next();
    }

    const rateLimitService = diContainer.get<RateLimitService>(
      TYPES.RateLimitService
    );

    await rateLimitService.checkRateLimit(email);
    next();
  } catch (error: unknown) {
    if (error instanceof TooManyRequestsError) {
      const retryAfter = error.retryAfter
        ? Math.ceil(error.retryAfter)
        : undefined;
      const response: RateLimitErrorResponse = {
        error: {
          message: error.message,
          code: "TooManyRequestsError",
          ...(retryAfter && { retryAfter }),
        },
      };
      res.status(429).json(response);
      return; // Don't call next() after sending response
    }
    next(error);
  }
};
