import { DataSource, Repository } from "typeorm";
import { LoginAttemptRepositoryImpl } from "../login-attempt-repository.impl";
import { LoginAttempt } from "../../../entities/login-attempt";

describe("LoginAttemptRepository", () => {
  let loginAttemptRepository: LoginAttemptRepositoryImpl;
  let mockDataSource: jest.Mocked<DataSource>;
  let mockRepository: jest.Mocked<Repository<LoginAttempt>>;

  const mockLoginAttempt: LoginAttempt = {
    id: "123e4567-e89b-12d3-a456-426614174000",
    identifier: "test@example.com",
    attempts: 3,
    blockedUntil: null,
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-01"),
  };

  beforeEach(() => {
    // Create mock repository
    mockRepository = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<Repository<LoginAttempt>>;

    // Create mock data source
    mockDataSource = {
      getRepository: jest.fn().mockReturnValue(mockRepository),
    } as unknown as jest.Mocked<DataSource>;

    // Create repository instance with mocked data source
    loginAttemptRepository = new LoginAttemptRepositoryImpl(mockDataSource);
  });

  describe("findByIdentifier", () => {
    it("should return a login attempt when found by identifier", async () => {
      mockRepository.findOne.mockResolvedValue(mockLoginAttempt);

      const result = await loginAttemptRepository.findByIdentifier(
        "test@example.com"
      );

      expect(result).toEqual(mockLoginAttempt);
      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { identifier: "test@example.com" },
      });
    });

    it("should return null when login attempt is not found", async () => {
      mockRepository.findOne.mockResolvedValue(null);

      const result = await loginAttemptRepository.findByIdentifier(
        "nonexistent@example.com"
      );

      expect(result).toBeNull();
      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { identifier: "nonexistent@example.com" },
      });
    });
  });

  describe("createOrUpdate", () => {
    it("should create a new login attempt when none exists", async () => {
      mockRepository.findOne.mockResolvedValue(null);
      const newAttempt = { ...mockLoginAttempt, attempts: 1 };
      mockRepository.create.mockReturnValue(newAttempt as LoginAttempt);
      mockRepository.save.mockResolvedValue(newAttempt as LoginAttempt);

      const result = await loginAttemptRepository.createOrUpdate(
        "test@example.com",
        1
      );

      expect(result).toEqual(newAttempt);
      expect(mockRepository.create).toHaveBeenCalledWith({
        identifier: "test@example.com",
        attempts: 1,
        blockedUntil: null,
      });
      expect(mockRepository.save).toHaveBeenCalledWith(newAttempt);
    });

    it("should update an existing login attempt", async () => {
      const updatedAttempt = {
        ...mockLoginAttempt,
        attempts: 5,
        blockedUntil: new Date("2024-01-02"),
      };
      mockRepository.findOne.mockResolvedValue(mockLoginAttempt);
      mockRepository.save.mockResolvedValue(updatedAttempt as LoginAttempt);

      const result = await loginAttemptRepository.createOrUpdate(
        "test@example.com",
        5,
        new Date("2024-01-02")
      );

      expect(result).toEqual(updatedAttempt);
      expect(mockRepository.save).toHaveBeenCalledWith({
        ...mockLoginAttempt,
        attempts: 5,
        blockedUntil: new Date("2024-01-02"),
      });
    });

    it("should handle null blockedUntil", async () => {
      const updatedAttempt = {
        ...mockLoginAttempt,
        attempts: 0,
        blockedUntil: null,
      };
      mockRepository.findOne.mockResolvedValue(mockLoginAttempt);
      mockRepository.save.mockResolvedValue(updatedAttempt as LoginAttempt);

      const result = await loginAttemptRepository.createOrUpdate(
        "test@example.com",
        0,
        null
      );

      expect(result.blockedUntil).toBeNull();
    });
  });

  describe("resetAttempts", () => {
    it("should reset attempts and blockedUntil when record exists", async () => {
      const resetAttempt = {
        ...mockLoginAttempt,
        attempts: 0,
        blockedUntil: null,
      };
      mockRepository.findOne.mockResolvedValue(mockLoginAttempt);
      mockRepository.save.mockResolvedValue(resetAttempt as LoginAttempt);

      await loginAttemptRepository.resetAttempts("test@example.com");

      expect(mockRepository.save).toHaveBeenCalledWith({
        ...mockLoginAttempt,
        attempts: 0,
        blockedUntil: null,
      });
    });

    it("should do nothing when record does not exist", async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await loginAttemptRepository.resetAttempts("nonexistent@example.com");

      expect(mockRepository.save).not.toHaveBeenCalled();
    });
  });

  describe("deleteExpired", () => {
    it("should delete expired login attempts", async () => {
      mockRepository.delete.mockResolvedValue({ affected: 2, raw: [] });

      await loginAttemptRepository.deleteExpired();

      expect(mockRepository.delete).toHaveBeenCalled();
      const callArg = mockRepository.delete.mock.calls[0][0];
      expect(callArg).toHaveProperty("blockedUntil");
    });
  });
});
