import { PasswordManagerService } from "../password-manager-service";

describe("PasswordManagerService", () => {
  let service: PasswordManagerService;

  beforeEach(() => {
    service = new PasswordManagerService();
  });

  describe("toHash", () => {
    it("returns a hashed password with a salt", async () => {
      const hash = await service.toHash("password123");

      expect(typeof hash).toBe("string");
      expect(hash).toContain(".");

      const [hashed, salt] = hash.split(".");
      expect(hashed).toBeDefined();
      expect(salt).toBeDefined();
    });

    it("produces different hashes for the same password", async () => {
      const hash1 = await service.toHash("password123");
      const hash2 = await service.toHash("password123");

      expect(hash1).not.toEqual(hash2);
    });
  });

  describe("compare", () => {
    it("returns true for a correct password", async () => {
      const password = "secure-password";
      const hash = await service.toHash(password);

      const result = await service.compare(hash, password);

      expect(result).toBe(true);
    });

    it("returns false for an incorrect password", async () => {
      const hash = await service.toHash("correct-password");

      const result = await service.compare(hash, "wrong-password");

      expect(result).toBe(false);
    });

    it("returns false if stored password format is invalid", async () => {
      const result = await service.compare("invalid-format", "password");

      expect(result).toBe(false);
    });
  });
});
