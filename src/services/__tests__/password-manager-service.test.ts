import {
  PasswordManagerService,
  PasswordManagerServiceImpl,
} from "../password-manager-service";

describe("PasswordManagerService", () => {
  let passwordManager: PasswordManagerService;

  beforeEach(() => {
    passwordManager = new PasswordManagerServiceImpl();
  });

  describe("toHash", () => {
    it("should hash a password successfully", async () => {
      const password = "TestPassword123!";
      const hash = await passwordManager.toHash(password);

      expect(hash).toBeDefined();
      expect(typeof hash).toBe("string");
      expect(hash).toContain(".");
      expect(hash.split(".").length).toBe(2);
    });

    it("should generate different hashes for the same password", async () => {
      const password = "TestPassword123!";
      const hash1 = await passwordManager.toHash(password);
      const hash2 = await passwordManager.toHash(password);

      expect(hash1).not.toBe(hash2);
    });

    it("should generate hash with salt and hashed password", async () => {
      const password = "TestPassword123!";
      const hash = await passwordManager.toHash(password);
      const [salt, hashedPassword] = hash.split(".");

      expect(salt).toBeDefined();
      expect(hashedPassword).toBeDefined();
      expect(salt.length).toBeGreaterThan(0);
      expect(hashedPassword.length).toBeGreaterThan(0);
    });
  });

  describe("compare", () => {
    it("should return true for matching password", async () => {
      const password = "TestPassword123!";
      const hash = await passwordManager.toHash(password);

      const result = await passwordManager.compare(hash, password);

      expect(result).toBe(true);
    });

    it("should return false for non-matching password", async () => {
      const password = "TestPassword123!";
      const wrongPassword = "WrongPassword456$";
      const hash = await passwordManager.toHash(password);

      const result = await passwordManager.compare(hash, wrongPassword);

      expect(result).toBe(false);
    });

    it("should return false for invalid hash format", async () => {
      const password = "TestPassword123!";
      const invalidHash = "invalid-hash-format";

      const result = await passwordManager.compare(invalidHash, password);

      expect(result).toBe(false);
    });

    it("should return false for empty salt", async () => {
      const password = "TestPassword123!";
      const invalidHash = ".hashedpassword";

      const result = await passwordManager.compare(invalidHash, password);

      expect(result).toBe(false);
    });

    it("should be case-sensitive", async () => {
      const password = "TestPassword123!";
      const hash = await passwordManager.toHash(password);

      const result = await passwordManager.compare(hash, "testpassword123!");

      expect(result).toBe(false);
    });
  });
});
