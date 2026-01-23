import { PasswordManagerService } from "../password-manager-service";

describe("PasswordManagerService", () => {
  const service = new PasswordManagerService();

  it("should generate different hashes for the same password due to random salt", async () => {
    const password = "Password123";
    const hash1 = await service.toHash(password);
    const hash2 = await service.toHash(password);

    expect(hash1).not.toBe(hash2);
  });

  it("should return true for correct password comparison", async () => {
    const password = "Password123";
    const hash = await service.toHash(password);
    const isValid = await service.compare(hash, password);

    expect(isValid).toBe(true);
  });

  it("should return false for incorrect password comparison", async () => {
    const password = "Password123";
    const hash = await service.toHash(password);
    const isValid = await service.compare(hash, "wrongpassword");

    expect(isValid).toBe(false);
  });
});
