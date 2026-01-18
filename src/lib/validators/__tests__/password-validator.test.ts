import { PasswordValidator } from "../password-validator";

describe("PasswordValidator", () => {
  describe("validate method", () => {
    it("should return true for valid passwords meeting all requirements", () => {
      expect(PasswordValidator.validate("Password123")).toBe(true);
      expect(PasswordValidator.validate("MyP@ssw0rd")).toBe(true);
      expect(PasswordValidator.validate("Test1234")).toBe(true);
      expect(PasswordValidator.validate("ValidPass1")).toBe(true);
    });

    it("should return false for passwords shorter than 8 characters", () => {
      expect(PasswordValidator.validate("Pass1")).toBe(false); // 5 chars
      expect(PasswordValidator.validate("Pass12")).toBe(false); // 6 chars
      expect(PasswordValidator.validate("Pass123")).toBe(false); // 7 chars
    });

    it("should return false for passwords without uppercase letter", () => {
      expect(PasswordValidator.validate("password123")).toBe(false);
      expect(PasswordValidator.validate("lowercase123")).toBe(false);
      expect(PasswordValidator.validate("alllower123")).toBe(false);
    });

    it("should return false for passwords without lowercase letter", () => {
      expect(PasswordValidator.validate("PASSWORD123")).toBe(false);
      expect(PasswordValidator.validate("ALLUPPER123")).toBe(false);
      expect(PasswordValidator.validate("UPPERCASE123")).toBe(false);
    });

    it("should return false for passwords without number", () => {
      expect(PasswordValidator.validate("Password")).toBe(false);
      expect(PasswordValidator.validate("MyPassword")).toBe(false);
      expect(PasswordValidator.validate("ValidPass")).toBe(false);
    });

    it("should return false for empty string", () => {
      expect(PasswordValidator.validate("")).toBe(false);
    });

    it("should handle passwords with exactly 8 characters", () => {
      expect(PasswordValidator.validate("Pass1234")).toBe(true);
      expect(PasswordValidator.validate("Test1234")).toBe(true);
    });

    it("should handle passwords with special characters", () => {
      expect(PasswordValidator.validate("Pass@123")).toBe(true);
      expect(PasswordValidator.validate("Test#123")).toBe(true);
      expect(PasswordValidator.validate("My$Pass1")).toBe(true);
      expect(PasswordValidator.validate("Valid!123")).toBe(true);
    });

    it("should handle passwords with multiple numbers", () => {
      expect(PasswordValidator.validate("Password12345")).toBe(true);
      expect(PasswordValidator.validate("Test123456")).toBe(true);
    });

    it("should handle passwords with multiple uppercase letters", () => {
      expect(PasswordValidator.validate("PASSWORD123")).toBe(false); // no lowercase
      expect(PasswordValidator.validate("Password123")).toBe(true);
      expect(PasswordValidator.validate("PASSword123")).toBe(true);
    });

    it("should handle passwords with multiple lowercase letters", () => {
      expect(PasswordValidator.validate("password123")).toBe(false); // no uppercase
      expect(PasswordValidator.validate("Password123")).toBe(true);
      expect(PasswordValidator.validate("passWord123")).toBe(true);
    });

    it("should handle edge cases with numbers at different positions", () => {
      expect(PasswordValidator.validate("1Password")).toBe(true);
      expect(PasswordValidator.validate("Password1")).toBe(true);
      expect(PasswordValidator.validate("Pass1word")).toBe(true);
    });

    it("should handle edge cases with uppercase at different positions", () => {
      expect(PasswordValidator.validate("PASSWORD123")).toBe(false); // no lowercase
      expect(PasswordValidator.validate("password123")).toBe(false); // no uppercase
      expect(PasswordValidator.validate("Password123")).toBe(true);
      expect(PasswordValidator.validate("pASSWORD123")).toBe(true);
    });
  });

  describe("getErrorMessage method", () => {
    it("should return descriptive error message", () => {
      const message = PasswordValidator.getErrorMessage();
      expect(message).toBe(
        "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number"
      );
    });

    it("should return consistent message on multiple calls", () => {
      const message1 = PasswordValidator.getErrorMessage();
      const message2 = PasswordValidator.getErrorMessage();
      expect(message1).toBe(message2);
      expect(message1).toBe(
        "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number"
      );
    });
  });
});
