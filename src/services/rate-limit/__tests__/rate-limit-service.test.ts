import { RateLimitServiceImpl } from "../rate-limit-service.impl";
import { LoginAttemptRepository } from "../../../repositories/login-attempt";
import { LoginAttempt } from "../../../entities/login-attempt";
import { TooManyRequestsError } from "../../../common/errors";

describe("RateLimitService", () => {
  let rateLimitService: RateLimitServiceImpl;
  let mockLoginAttemptRepository: jest.Mocked<LoginAttemptRepository>;

  const mockLoginAttempt: LoginAttempt = {
    id: "123e4567-e89b-12d3-a456-426614174000",
    identifier: "test@example.com",
    attempts: 3,
    blockedUntil: null,
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-01"),
  };

  beforeEach(() => {
    // Create mocks
    mockLoginAttemptRepository = {
      findByIdentifier: jest.fn(),
      createOrUpdate: jest.fn(),
      resetAttempts: jest.fn(),
      deleteExpired: jest.fn(),
    };

    // Set default environment variables
    process.env.RATE_LIMIT_MAX_ATTEMPTS = "5";
    process.env.RATE_LIMIT_WINDOW_MS = "900000"; // 15 minutes
    process.env.RATE_LIMIT_BLOCK_DURATION_MS = "3600000"; // 1 hour

    // Create service instance
    rateLimitService = new RateLimitServiceImpl(mockLoginAttemptRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
    delete process.env.RATE_LIMIT_MAX_ATTEMPTS;
    delete process.env.RATE_LIMIT_WINDOW_MS;
    delete process.env.RATE_LIMIT_BLOCK_DURATION_MS;
  });

  describe("checkRateLimit", () => {
    it("should allow request when no previous attempts exist", async () => {
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(null);

      await expect(
        rateLimitService.checkRateLimit("test@example.com")
      ).resolves.not.toThrow();

      expect(mockLoginAttemptRepository.findByIdentifier).toHaveBeenCalledWith(
        "test@example.com"
      );
    });

    it("should throw TooManyRequestsError when currently blocked", async () => {
      const blockedUntil = new Date(Date.now() + 3600000); // 1 hour from now
      const blockedAttempt: LoginAttempt = {
        ...mockLoginAttempt,
        blockedUntil,
      };
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(
        blockedAttempt
      );

      await expect(
        rateLimitService.checkRateLimit("test@example.com")
      ).rejects.toThrow(TooManyRequestsError);

      const error = await rateLimitService
        .checkRateLimit("test@example.com")
        .catch((e) => e);
      expect(error).toBeInstanceOf(TooManyRequestsError);
      expect(error.retryAfter).toBeGreaterThan(0);
    });

    it("should reset attempts when block has expired", async () => {
      const expiredBlock = new Date(Date.now() - 1000); // 1 second ago
      const expiredAttempt: LoginAttempt = {
        ...mockLoginAttempt,
        blockedUntil: expiredBlock,
      };
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(
        expiredAttempt
      );
      mockLoginAttemptRepository.resetAttempts.mockResolvedValue();

      await expect(
        rateLimitService.checkRateLimit("test@example.com")
      ).resolves.not.toThrow();

      expect(mockLoginAttemptRepository.resetAttempts).toHaveBeenCalledWith(
        "test@example.com"
      );
    });

    it("should reset attempts when window has expired", async () => {
      const oldDate = new Date(Date.now() - 1000000); // Old date
      const oldAttempt: LoginAttempt = {
        ...mockLoginAttempt,
        createdAt: oldDate,
        attempts: 3,
      };
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(oldAttempt);
      mockLoginAttemptRepository.resetAttempts.mockResolvedValue();

      await expect(
        rateLimitService.checkRateLimit("test@example.com")
      ).resolves.not.toThrow();

      expect(mockLoginAttemptRepository.resetAttempts).toHaveBeenCalledWith(
        "test@example.com"
      );
    });

    it("should throw TooManyRequestsError when attempts exceed max", async () => {
      const maxAttempts = 5;
      const exceededAttempt: LoginAttempt = {
        ...mockLoginAttempt,
        attempts: maxAttempts,
        createdAt: new Date(), // Recent
      };
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(
        exceededAttempt
      );
      mockLoginAttemptRepository.createOrUpdate.mockResolvedValue(
        exceededAttempt
      );

      await expect(
        rateLimitService.checkRateLimit("test@example.com")
      ).rejects.toThrow(TooManyRequestsError);

      expect(mockLoginAttemptRepository.createOrUpdate).toHaveBeenCalled();
    });

    it("should normalize email to lowercase", async () => {
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(null);

      await rateLimitService.checkRateLimit("Test@Example.COM");

      expect(mockLoginAttemptRepository.findByIdentifier).toHaveBeenCalledWith(
        "test@example.com"
      );
    });
  });

  describe("recordFailedAttempt", () => {
    it("should create new attempt record when none exists", async () => {
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(null);
      const newAttempt: LoginAttempt = {
        ...mockLoginAttempt,
        attempts: 1,
      };
      mockLoginAttemptRepository.createOrUpdate.mockResolvedValue(newAttempt);

      await rateLimitService.recordFailedAttempt("test@example.com");

      expect(mockLoginAttemptRepository.createOrUpdate).toHaveBeenCalledWith(
        "test@example.com",
        1,
        null
      );
    });

    it("should increment attempts when record exists", async () => {
      const existingAttempt: LoginAttempt = {
        ...mockLoginAttempt,
        attempts: 2,
        createdAt: new Date(), // Recent
      };
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(
        existingAttempt
      );
      const updatedAttempt: LoginAttempt = {
        ...existingAttempt,
        attempts: 3,
      };
      mockLoginAttemptRepository.createOrUpdate.mockResolvedValue(
        updatedAttempt
      );

      await rateLimitService.recordFailedAttempt("test@example.com");

      expect(mockLoginAttemptRepository.createOrUpdate).toHaveBeenCalledWith(
        "test@example.com",
        3,
        null
      );
    });

    it("should reset attempts when window has expired", async () => {
      const oldDate = new Date(Date.now() - 1000000); // Old date
      const oldAttempt: LoginAttempt = {
        ...mockLoginAttempt,
        attempts: 3,
        createdAt: oldDate,
      };
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(oldAttempt);
      const newAttempt: LoginAttempt = {
        ...mockLoginAttempt,
        attempts: 1,
      };
      mockLoginAttemptRepository.createOrUpdate.mockResolvedValue(newAttempt);

      await rateLimitService.recordFailedAttempt("test@example.com");

      expect(mockLoginAttemptRepository.createOrUpdate).toHaveBeenCalledWith(
        "test@example.com",
        1,
        null
      );
    });

    it("should block when attempts reach max", async () => {
      const maxAttempts = 5;
      const nearMaxAttempt: LoginAttempt = {
        ...mockLoginAttempt,
        attempts: maxAttempts - 1,
        createdAt: new Date(),
      };
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(
        nearMaxAttempt
      );
      const blockedAttempt: LoginAttempt = {
        ...nearMaxAttempt,
        attempts: maxAttempts,
        blockedUntil: new Date(Date.now() + 3600000),
      };
      mockLoginAttemptRepository.createOrUpdate.mockResolvedValue(
        blockedAttempt
      );

      await rateLimitService.recordFailedAttempt("test@example.com");

      const callArgs = mockLoginAttemptRepository.createOrUpdate.mock.calls[0];
      expect(callArgs[0]).toBe("test@example.com");
      expect(callArgs[1]).toBe(maxAttempts);
      expect(callArgs[2]).toBeInstanceOf(Date);
    });

    it("should normalize email to lowercase", async () => {
      mockLoginAttemptRepository.findByIdentifier.mockResolvedValue(null);
      mockLoginAttemptRepository.createOrUpdate.mockResolvedValue(
        mockLoginAttempt
      );

      await rateLimitService.recordFailedAttempt("Test@Example.COM");

      expect(mockLoginAttemptRepository.createOrUpdate).toHaveBeenCalledWith(
        "test@example.com",
        1,
        null
      );
    });
  });

  describe("recordSuccessfulAttempt", () => {
    it("should reset attempts on successful login", async () => {
      mockLoginAttemptRepository.resetAttempts.mockResolvedValue();

      await rateLimitService.recordSuccessfulAttempt("test@example.com");

      expect(mockLoginAttemptRepository.resetAttempts).toHaveBeenCalledWith(
        "test@example.com"
      );
    });

    it("should normalize email to lowercase", async () => {
      mockLoginAttemptRepository.resetAttempts.mockResolvedValue();

      await rateLimitService.recordSuccessfulAttempt("Test@Example.COM");

      expect(mockLoginAttemptRepository.resetAttempts).toHaveBeenCalledWith(
        "test@example.com"
      );
    });
  });

  describe("configuration", () => {
    it("should use default values when env vars are not set", () => {
      delete process.env.RATE_LIMIT_MAX_ATTEMPTS;
      delete process.env.RATE_LIMIT_WINDOW_MS;
      delete process.env.RATE_LIMIT_BLOCK_DURATION_MS;

      const service = new RateLimitServiceImpl(mockLoginAttemptRepository);

      // Service should be created without errors
      expect(service).toBeInstanceOf(RateLimitServiceImpl);
    });

    it("should use custom values from env vars", () => {
      process.env.RATE_LIMIT_MAX_ATTEMPTS = "10";
      process.env.RATE_LIMIT_WINDOW_MS = "1800000";
      process.env.RATE_LIMIT_BLOCK_DURATION_MS = "7200000";

      const service = new RateLimitServiceImpl(mockLoginAttemptRepository);

      // Service should be created without errors
      expect(service).toBeInstanceOf(RateLimitServiceImpl);
    });
  });
});
