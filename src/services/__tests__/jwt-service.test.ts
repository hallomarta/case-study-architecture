import { JwtService, JwtServiceImpl } from "../jwt-service";
import { UnauthorizedError } from "../../lib/errors";
import { Logger } from "../../lib/logger";

describe("JwtService", () => {
  let jwtService: JwtService;
  let logger: jest.Mocked<Logger>;
  const userId = "123qwe-asd456";
  const email = "test@example.com";

  beforeEach(() => {
    process.env.JWT_SECRET = "test_secret";
    process.env.JWT_EXPIRES_IN = "15m";
    process.env.JWT_REFRESH_SECRET = "test_refresh_secret";
    process.env.JWT_REFRESH_EXPIRES_IN = "7d";

    logger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    } as unknown as jest.Mocked<Logger>;

    jwtService = new JwtServiceImpl(logger);
  });

  describe("generateAccessToken", () => {
    it("should generate a valid access token", () => {
      const token = jwtService.generateAccessToken(userId, email);

      expect(token).toBeDefined();
      expect(typeof token).toBe("string");
      expect(token.split(".").length).toBe(3);
    });

    it("should include userId and email in token payload", () => {
      const token = jwtService.generateAccessToken(userId, email);
      const payload = jwtService.verifyAccessToken(token);

      expect(payload.userId).toBe(userId);
      expect(payload.email).toBe(email);
      expect(payload.type).toBe("access");
    });
  });

  describe("generateRefreshToken", () => {
    it("should generate a valid refresh token", () => {
      const token = jwtService.generateRefreshToken(userId, email);

      expect(token).toBeDefined();
      expect(typeof token).toBe("string");
      expect(token.split(".").length).toBe(3);
    });

    it("should include userId and email in refresh token payload", () => {
      const token = jwtService.generateRefreshToken(userId, email);
      const payload = jwtService.verifyRefreshToken(token);

      expect(payload.userId).toBe(userId);
      expect(payload.email).toBe(email);
      expect(payload.type).toBe("refresh");
    });
  });

  describe("generateTokenPair", () => {
    it("should generate both access and refresh tokens", () => {
      const tokens = jwtService.generateTokenPair(userId, email);

      expect(tokens.accessToken).toBeDefined();
      expect(tokens.refreshToken).toBeDefined();
      expect(tokens.accessToken).not.toBe(tokens.refreshToken);
    });
  });

  describe("verifyAccessToken", () => {
    it("should verify a valid access token", () => {
      const token = jwtService.generateAccessToken(userId, email);
      const payload = jwtService.verifyAccessToken(token);

      expect(payload.userId).toBe(userId);
      expect(payload.email).toBe(email);
    });

    it("should throw UnauthorizedError for invalid token", () => {
      expect(() => jwtService.verifyAccessToken("invalid.token.here")).toThrow(
        UnauthorizedError,
      );
    });

    it("should throw UnauthorizedError for refresh token used as access token", () => {
      const refreshToken = jwtService.generateRefreshToken(userId, email);

      expect(() => jwtService.verifyAccessToken(refreshToken)).toThrow(
        UnauthorizedError,
      );
    });
  });

  describe("verifyRefreshToken", () => {
    it("should verify a valid refresh token", () => {
      const token = jwtService.generateRefreshToken(userId, email);
      const payload = jwtService.verifyRefreshToken(token);

      expect(payload.userId).toBe(userId);
      expect(payload.email).toBe(email);
    });

    it("should throw UnauthorizedError for invalid refresh token", () => {
      expect(() => jwtService.verifyRefreshToken("invalid.token.here")).toThrow(
        UnauthorizedError,
      );
    });

    it("should throw UnauthorizedError for access token used as refresh token", () => {
      const accessToken = jwtService.generateAccessToken(userId, email);

      expect(() => jwtService.verifyRefreshToken(accessToken)).toThrow(
        UnauthorizedError,
      );
    });
  });

  describe("getRefreshTokenExpirationDate", () => {
    it("should calculate refresh token expiration date correctly", () => {
      const now = new Date();
      const expiresAt = jwtService.getRefreshTokenExpirationDate();

      expect(expiresAt.getTime()).toBeGreaterThan(now.getTime());
      const expectedTime = 7 * 24 * 60 * 60 * 1000; // 7days
      const actualDiff = expiresAt.getTime() - now.getTime();
      // Allow some milliseconds difference due to execution time
      expect(Math.abs(actualDiff - expectedTime)).toBeLessThan(1000);
    });

    it("should throw error for invalid refresh token expiration configuration", () => {
      // Create a new instance with invalid config
      process.env.JWT_REFRESH_EXPIRES_IN = "invalid";
      const invalidJwtService = new JwtServiceImpl(logger);

      expect(() => invalidJwtService.getRefreshTokenExpirationDate()).toThrow(
        "Invalid refresh token expiration configuration",
      );

      // Restore valid config
      process.env.JWT_REFRESH_EXPIRES_IN = "7d";
    });
  });
});
