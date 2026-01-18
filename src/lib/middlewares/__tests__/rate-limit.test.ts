import { Request, Response, NextFunction } from "express";
import { rateLimitLogin } from "../rate-limit";
import { RateLimitService } from "../../../services/rate-limit";
import { TooManyRequestsError } from "../../../common/errors";
import { diContainer } from "../../../../inversify.config";
import { TYPES } from "../../../common/types";

// Mock the container
jest.mock("../../../../inversify.config", () => ({
  diContainer: {
    get: jest.fn(),
  },
}));

describe("rateLimitLogin middleware", () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let mockRateLimitService: jest.Mocked<RateLimitService>;

  beforeEach(() => {
    mockRequest = {
      body: {},
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();

    mockRateLimitService = {
      checkRateLimit: jest.fn(),
      recordFailedAttempt: jest.fn(),
      recordSuccessfulAttempt: jest.fn(),
    };

    (diContainer.get as jest.Mock).mockReturnValue(mockRateLimitService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("successful rate limit check", () => {
    it("should call next() when rate limit check passes", async () => {
      mockRequest.body = { email: "test@example.com" };
      mockRateLimitService.checkRateLimit.mockResolvedValue(undefined);

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockRateLimitService.checkRateLimit).toHaveBeenCalledWith(
        "test@example.com"
      );
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it("should pass email to rate limit service", async () => {
      mockRequest.body = { email: "Test@Example.COM" };
      mockRateLimitService.checkRateLimit.mockResolvedValue(undefined);

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // Email normalization happens in the service, not middleware
      expect(mockRateLimitService.checkRateLimit).toHaveBeenCalledWith(
        "Test@Example.COM"
      );
    });
  });

  describe("rate limit exceeded", () => {
    it("should return 429 status when rate limit is exceeded", async () => {
      mockRequest.body = { email: "test@example.com" };
      const retryAfter = 3600;
      const error = new TooManyRequestsError(
        "Too many login attempts. Please try again later.",
        retryAfter
      );
      mockRateLimitService.checkRateLimit.mockRejectedValue(error);

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(429);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: {
          message: "Too many login attempts. Please try again later.",
          code: "TooManyRequestsError",
          retryAfter: 3600,
        },
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should return 429 without retryAfter when not provided", async () => {
      mockRequest.body = { email: "test@example.com" };
      const error = new TooManyRequestsError(
        "Too many login attempts. Please try again later."
      );
      mockRateLimitService.checkRateLimit.mockRejectedValue(error);

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(429);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: {
          message: "Too many login attempts. Please try again later.",
          code: "TooManyRequestsError",
        },
      });
    });
  });

  describe("missing email", () => {
    it("should call next() when email is missing", async () => {
      mockRequest.body = {};

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockRateLimitService.checkRateLimit).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledTimes(1);
    });

    it("should call next() when email is not a string", async () => {
      mockRequest.body = { email: 123 };

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockRateLimitService.checkRateLimit).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledTimes(1);
    });

    it("should call next() when email is null", async () => {
      mockRequest.body = { email: null };

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockRateLimitService.checkRateLimit).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalledTimes(1);
    });
  });

  describe("error handling", () => {
    it("should pass non-rate-limit errors to next()", async () => {
      mockRequest.body = { email: "test@example.com" };
      const error = new Error("Unexpected error");
      mockRateLimitService.checkRateLimit.mockRejectedValue(error);

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it("should handle container errors", async () => {
      mockRequest.body = { email: "test@example.com" };
      (diContainer.get as jest.Mock).mockImplementation(() => {
        throw new Error("Container error");
      });

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      const callArg = (mockNext as jest.Mock).mock.calls[0][0];
      expect(callArg).toBeInstanceOf(Error);
    });
  });

  describe("container integration", () => {
    it("should get RateLimitService from container", async () => {
      mockRequest.body = { email: "test@example.com" };
      mockRateLimitService.checkRateLimit.mockResolvedValue(undefined);

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(diContainer.get).toHaveBeenCalledWith(TYPES.RateLimitService);
    });
  });

  describe("edge cases", () => {
    it("should handle rate limit service throwing non-TooManyRequestsError", async () => {
      mockRequest.body = { email: "test@example.com" };
      const unexpectedError = new Error("Unexpected service error");
      mockRateLimitService.checkRateLimit.mockRejectedValue(unexpectedError);

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(unexpectedError);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it("should handle container get() failures", async () => {
      mockRequest.body = { email: "test@example.com" };
      (diContainer.get as jest.Mock).mockImplementation(() => {
        throw new Error("Container error");
      });

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      const callArg = (mockNext as jest.Mock).mock.calls[0][0];
      expect(callArg).toBeInstanceOf(Error);
    });

    it("should handle concurrent rate limit checks", async () => {
      mockRequest.body = { email: "test@example.com" };
      mockRateLimitService.checkRateLimit.mockResolvedValue(undefined);

      // Simulate concurrent calls
      const promises = [
        rateLimitLogin(
          mockRequest as Request,
          mockResponse as Response,
          mockNext
        ),
        rateLimitLogin(
          mockRequest as Request,
          mockResponse as Response,
          mockNext
        ),
        rateLimitLogin(
          mockRequest as Request,
          mockResponse as Response,
          mockNext
        ),
      ];

      await Promise.all(promises);

      expect(mockRateLimitService.checkRateLimit).toHaveBeenCalledTimes(3);
      expect(mockNext).toHaveBeenCalledTimes(3);
    });

    it("should handle email with leading/trailing whitespace", async () => {
      mockRequest.body = { email: "  test@example.com  " };
      mockRateLimitService.checkRateLimit.mockResolvedValue(undefined);

      await rateLimitLogin(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // Email should be passed as-is to service (normalization happens in service)
      expect(mockRateLimitService.checkRateLimit).toHaveBeenCalledWith(
        "  test@example.com  "
      );
    });
  });
});
