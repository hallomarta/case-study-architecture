import { DataSource, Repository } from "typeorm";
import { PasswordResetTokenRepositoryImpl } from "../password-reset-token-repository.impl";
import { PasswordResetToken } from "../../../entities/password-reset-token";
import { TYPES } from "../../../common/types";

describe("PasswordResetTokenRepository", () => {
  let repository: PasswordResetTokenRepositoryImpl;
  let mockDataSource: jest.Mocked<DataSource>;
  let mockTypeOrmRepository: jest.Mocked<Repository<PasswordResetToken>>;

  const mockPasswordResetToken: PasswordResetToken = {
    id: "token-id-123",
    token: "hashed:token:value",
    userId: "user-id-123",
    expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
    usedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as PasswordResetToken;

  beforeEach(() => {
    // Create mock TypeORM repository
    mockTypeOrmRepository = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
      update: jest.fn(),
    } as any;

    // Create mock DataSource
    mockDataSource = {
      getRepository: jest.fn().mockReturnValue(mockTypeOrmRepository),
    } as any;

    // Create repository instance
    repository = new PasswordResetTokenRepositoryImpl(mockDataSource);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("findByToken", () => {
    it("should find password reset token by hashed token value", async () => {
      const hashedToken = "hashed:token:value";
      mockTypeOrmRepository.findOne.mockResolvedValue(mockPasswordResetToken);

      const result = await repository.findByToken(hashedToken);

      expect(result).toEqual(mockPasswordResetToken);
      expect(mockDataSource.getRepository).toHaveBeenCalledWith(
        PasswordResetToken
      );
      expect(mockTypeOrmRepository.findOne).toHaveBeenCalledWith({
        where: { token: hashedToken },
      });
    });

    it("should return null when token not found", async () => {
      mockTypeOrmRepository.findOne.mockResolvedValue(null);

      const result = await repository.findByToken("nonexistent:token");

      expect(result).toBeNull();
    });
  });

  describe("findByUserId", () => {
    it("should find password reset token by user ID", async () => {
      const userId = "user-id-123";
      mockTypeOrmRepository.findOne.mockResolvedValue(mockPasswordResetToken);

      const result = await repository.findByUserId(userId);

      expect(result).toEqual(mockPasswordResetToken);
      expect(mockDataSource.getRepository).toHaveBeenCalledWith(
        PasswordResetToken
      );
      expect(mockTypeOrmRepository.findOne).toHaveBeenCalledWith({
        where: { userId },
        order: { createdAt: "DESC" },
      });
    });

    it("should return null when user has no password reset token", async () => {
      mockTypeOrmRepository.findOne.mockResolvedValue(null);

      const result = await repository.findByUserId("nonexistent-user-id");

      expect(result).toBeNull();
    });
  });

  describe("create", () => {
    it("should create a new password reset token", async () => {
      const tokenData = {
        token: "hashed:token:value",
        userId: "user-id-123",
        expiresAt: new Date(),
      };

      mockTypeOrmRepository.create.mockReturnValue(
        mockPasswordResetToken as any
      );
      mockTypeOrmRepository.save.mockResolvedValue(mockPasswordResetToken);

      const result = await repository.create(tokenData);

      expect(result).toEqual(mockPasswordResetToken);
      expect(mockTypeOrmRepository.create).toHaveBeenCalledWith(tokenData);
      expect(mockTypeOrmRepository.save).toHaveBeenCalledWith(
        mockPasswordResetToken
      );
    });
  });

  describe("deleteByUserId", () => {
    it("should delete all password reset tokens for a user", async () => {
      const userId = "user-id-123";
      mockTypeOrmRepository.delete.mockResolvedValue({ affected: 1 } as any);

      await repository.deleteByUserId(userId);

      expect(mockDataSource.getRepository).toHaveBeenCalledWith(
        PasswordResetToken
      );
      expect(mockTypeOrmRepository.delete).toHaveBeenCalledWith({ userId });
    });
  });

  describe("delete", () => {
    it("should delete a specific password reset token by ID", async () => {
      const tokenId = "token-id-123";
      mockTypeOrmRepository.delete.mockResolvedValue({ affected: 1 } as any);

      await repository.delete(tokenId);

      expect(mockDataSource.getRepository).toHaveBeenCalledWith(
        PasswordResetToken
      );
      expect(mockTypeOrmRepository.delete).toHaveBeenCalledWith({
        id: tokenId,
      });
    });
  });

  describe("deleteExpired", () => {
    it("should delete all expired password reset tokens", async () => {
      const now = new Date();
      mockTypeOrmRepository.delete.mockResolvedValue({ affected: 5 } as any);

      await repository.deleteExpired();

      expect(mockDataSource.getRepository).toHaveBeenCalledWith(
        PasswordResetToken
      );
      expect(mockTypeOrmRepository.delete).toHaveBeenCalledWith({
        expiresAt: expect.any(Object), // LessThan(now)
      });
    });
  });

  describe("markAsUsed", () => {
    it("should mark a password reset token as used", async () => {
      const tokenId = "token-id-123";
      mockTypeOrmRepository.update.mockResolvedValue({ affected: 1 } as any);

      await repository.markAsUsed(tokenId);

      expect(mockDataSource.getRepository).toHaveBeenCalledWith(
        PasswordResetToken
      );
      expect(mockTypeOrmRepository.update).toHaveBeenCalledWith(
        tokenId,
        expect.objectContaining({
          usedAt: expect.any(Date),
        })
      );
    });
  });
});
