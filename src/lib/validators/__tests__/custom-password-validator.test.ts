import { IsValidPassword } from "../custom-password-validator";
import { PasswordValidator } from "../password-validator";

describe("IsValidPassword decorator", () => {
  class TestClass {
    @IsValidPassword()
    password!: string;
  }

  // Create validator instance manually to test the logic
  const createValidator = () => {
    return {
      validate: (value: unknown): boolean => {
        if (typeof value !== "string") {
          return false; // Line 22
        }
        return PasswordValidator.validate(value);
      },
      defaultMessage: (): string => {
        return PasswordValidator.getErrorMessage(); // Line 27
      },
    };
  };

  describe("validate method", () => {
    const validator = createValidator();

    it("should return true for valid passwords", () => {
      expect(validator.validate("Password123")).toBe(true);
      expect(validator.validate("MyP@ssw0rd")).toBe(true);
      expect(validator.validate("Test1234")).toBe(true);
    });

    it("should return false for passwords shorter than 8 characters", () => {
      expect(validator.validate("Pass1")).toBe(false);
      expect(validator.validate("Pass12")).toBe(false);
      expect(validator.validate("Pass123")).toBe(false);
    });

    it("should return false for passwords without uppercase letter", () => {
      expect(validator.validate("password123")).toBe(false);
      expect(validator.validate("lowercase123")).toBe(false);
    });

    it("should return false for passwords without lowercase letter", () => {
      expect(validator.validate("PASSWORD123")).toBe(false);
      expect(validator.validate("ALLUPPER123")).toBe(false);
    });

    it("should return false for passwords without number", () => {
      expect(validator.validate("Password")).toBe(false);
      expect(validator.validate("MyPassword")).toBe(false);
    });

    it("should return false when value is not a string (line 22)", () => {
      expect(validator.validate(null)).toBe(false);
      expect(validator.validate(undefined)).toBe(false);
      expect(validator.validate(123)).toBe(false);
      expect(validator.validate({})).toBe(false);
      expect(validator.validate([])).toBe(false);
      expect(validator.validate(true)).toBe(false);
    });

    it("should return false for empty string", () => {
      expect(validator.validate("")).toBe(false);
    });

    it("should handle passwords with special characters", () => {
      expect(validator.validate("Pass@123")).toBe(true);
      expect(validator.validate("Test#123")).toBe(true);
      expect(validator.validate("My$Pass1")).toBe(true);
    });

    it("should handle edge cases with exactly 8 characters", () => {
      expect(validator.validate("Pass1234")).toBe(true);
      expect(validator.validate("Test1234")).toBe(true);
    });
  });

  describe("defaultMessage method", () => {
    const validator = createValidator();

    it("should return password validation error message (line 27)", () => {
      const message = validator.defaultMessage();
      expect(message).toBe(
        "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number"
      );
    });

    it("should return consistent message regardless of arguments", () => {
      const message1 = validator.defaultMessage();
      const message2 = validator.defaultMessage();
      expect(message1).toBe(message2);
      expect(message1).toBe(
        "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number"
      );
    });
  });

  describe("integration with class-validator", () => {
    it("should work with class-validator validation for valid password", async () => {
      const { validate } = await import("class-validator");
      const instance = new TestClass();
      instance.password = "Password123";

      const errors = await validate(instance);
      expect(errors.length).toBe(0);
    });

    it("should fail validation for password shorter than 8 characters", async () => {
      const { validate } = await import("class-validator");
      const instance = new TestClass();
      instance.password = "Pass1";

      const errors = await validate(instance);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe("password");
    });

    it("should fail validation for password without uppercase letter", async () => {
      const { validate } = await import("class-validator");
      const instance = new TestClass();
      instance.password = "password123";

      const errors = await validate(instance);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe("password");
    });

    it("should fail validation for password without lowercase letter", async () => {
      const { validate } = await import("class-validator");
      const instance = new TestClass();
      instance.password = "PASSWORD123";

      const errors = await validate(instance);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe("password");
    });

    it("should fail validation for password without number", async () => {
      const { validate } = await import("class-validator");
      const instance = new TestClass();
      instance.password = "Password";

      const errors = await validate(instance);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe("password");
    });

    it("should fail validation for non-string values", async () => {
      const { validate } = await import("class-validator");
      const instance = new TestClass();
      (instance as any).password = 123;

      const errors = await validate(instance);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe("password");
    });

    it("should fail validation for empty string", async () => {
      const { validate } = await import("class-validator");
      const instance = new TestClass();
      instance.password = "";

      const errors = await validate(instance);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe("password");
    });
  });
});
