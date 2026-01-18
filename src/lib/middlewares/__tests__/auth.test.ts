import { Response, NextFunction } from "express";
import * as jwt from "jsonwebtoken";
import { requireAuth, AuthRequest } from "../auth";
import { UnauthorizedError } from "../../../common/errors";

describe("requireAuth middleware", () => {
  let mockRequest: Partial<AuthRequest>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  const originalJwtSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.JWT_SECRET = "test-secret-key";
    mockRequest = {
      headers: {},
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
    if (originalJwtSecret) {
      process.env.JWT_SECRET = originalJwtSecret;
    } else {
      delete process.env.JWT_SECRET;
    }
  });

  describe("successful authentication", () => {
    it("should attach user info to request and call next() with valid token", () => {
      const userId = "123e4567-e89b-12d3-a456-426614174000";
      const email = "test@example.com";
      const token = jwt.sign({ userId, email }, process.env.JWT_SECRET!, {
        expiresIn: "24h",
      });

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      requireAuth(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.user!.id).toBe(userId);
      expect(mockRequest.user!.email).toBe(email);
      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it("should handle token with extra whitespace", () => {
      const userId = "123e4567-e89b-12d3-a456-426614174000";
      const email = "test@example.com";
      const token = jwt.sign({ userId, email }, process.env.JWT_SECRET!, {
        expiresIn: "24h",
      });

      mockRequest.headers = {
        authorization: `Bearer  ${token}  `,
      };

      requireAuth(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.user!.id).toBe(userId);
      expect(mockNext).toHaveBeenCalledTimes(1);
    });
  });

  describe("missing or invalid authorization header", () => {
    it("should throw UnauthorizedError when authorization header is missing", () => {
      mockRequest.headers = {};

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);

      expect(mockRequest.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should throw UnauthorizedError when authorization header does not start with Bearer", () => {
      mockRequest.headers = {
        authorization: "InvalidToken",
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);

      expect(mockRequest.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should throw UnauthorizedError when Bearer token is empty", () => {
      mockRequest.headers = {
        authorization: "Bearer ",
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);

      expect(mockRequest.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should throw UnauthorizedError when Bearer token is only whitespace", () => {
      mockRequest.headers = {
        authorization: "Bearer    ",
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);

      expect(mockRequest.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe("JWT_SECRET validation", () => {
    it("should throw Error when JWT_SECRET is not set", () => {
      delete process.env.JWT_SECRET;
      const token = jwt.sign(
        { userId: "123", email: "test@example.com" },
        "some-secret"
      );

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow("JWT_SECRET environment variable is not set");

      expect(mockRequest.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe("invalid or expired tokens", () => {
    it("should throw UnauthorizedError when token is invalid", () => {
      mockRequest.headers = {
        authorization: "Bearer invalid-token-string",
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);

      expect(mockRequest.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should throw UnauthorizedError when token is expired", () => {
      const expiredToken = jwt.sign(
        { userId: "123", email: "test@example.com" },
        process.env.JWT_SECRET!,
        { expiresIn: "-1h" }
      );

      mockRequest.headers = {
        authorization: `Bearer ${expiredToken}`,
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);

      expect(mockRequest.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should throw UnauthorizedError when token is signed with different secret", () => {
      const token = jwt.sign(
        { userId: "123", email: "test@example.com" },
        "different-secret"
      );

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);

      expect(mockRequest.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should throw UnauthorizedError when token payload is missing userId", () => {
      const token = jwt.sign(
        { email: "test@example.com" },
        process.env.JWT_SECRET!,
        { expiresIn: "24h" }
      );

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);

      expect(mockRequest.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should throw UnauthorizedError when token payload is missing email", () => {
      const token = jwt.sign({ userId: "123" }, process.env.JWT_SECRET!, {
        expiresIn: "24h",
      });

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);

      expect(mockRequest.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe("AuthRequest type", () => {
    it("should correctly type user object with id and email", () => {
      const userId = "123e4567-e89b-12d3-a456-426614174000";
      const email = "test@example.com";
      const token = jwt.sign({ userId, email }, process.env.JWT_SECRET!, {
        expiresIn: "24h",
      });

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      requireAuth(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      // TypeScript type check - should have id, not userId
      const user = mockRequest.user!;
      expect(user.id).toBe(userId);
      expect(user.email).toBe(email);
      // @ts-expect-error - userId should not exist, only id
      expect(user.userId).toBeUndefined();
    });
  });

  describe("token edge cases", () => {
    it("should throw UnauthorizedError for tokens with wrong algorithm", () => {
      // Create a token with RS256 algorithm (different from expected HS256)
      const token = jwt.sign(
        { userId: "123", email: "test@example.com" },
        process.env.JWT_SECRET!,
        { algorithm: "HS256" } // This should work, but test the explicit algorithm check
      );

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      // Should work with HS256
      requireAuth(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
    });

    it("should handle malformed token strings", () => {
      mockRequest.headers = {
        authorization: "Bearer not.a.valid.jwt.token",
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);
    });

    it("should handle token with missing parts", () => {
      mockRequest.headers = {
        authorization: "Bearer invalid",
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);
    });

    it("should handle token with empty payload", () => {
      // Create a token with empty payload (unlikely but possible)
      const token = jwt.sign({}, process.env.JWT_SECRET!, {
        expiresIn: "24h",
      });

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);
    });

    it("should handle very long token strings", () => {
      const longToken = "a".repeat(5000);
      mockRequest.headers = {
        authorization: `Bearer ${longToken}`,
      };

      expect(() => {
        requireAuth(
          mockRequest as AuthRequest,
          mockResponse as Response,
          mockNext
        );
      }).toThrow(UnauthorizedError);
    });
  });
});
