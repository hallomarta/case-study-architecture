import { EmailValidator } from "../email-validator";

describe("EmailValidator", () => {
  describe("validate method", () => {
    it("should return true for valid email addresses", () => {
      expect(EmailValidator.validate("test@example.com")).toBe(true);
      expect(EmailValidator.validate("user.name@example.co.uk")).toBe(true);
      expect(EmailValidator.validate("user+tag@example.com")).toBe(true);
      expect(EmailValidator.validate("user_name@example.com")).toBe(true);
      expect(EmailValidator.validate("user123@example.com")).toBe(true);
      expect(EmailValidator.validate("test.email@subdomain.example.com")).toBe(
        true
      );
    });

    it("should return false for invalid email addresses", () => {
      expect(EmailValidator.validate("invalid-email")).toBe(false);
      expect(EmailValidator.validate("test@test")).toBe(false);
      expect(EmailValidator.validate("@example.com")).toBe(false);
      expect(EmailValidator.validate("test@")).toBe(false);
      expect(EmailValidator.validate("test@.com")).toBe(false);
    });

    it("should return false when value is null or undefined", () => {
      expect(EmailValidator.validate(null as any)).toBe(false);
      expect(EmailValidator.validate(undefined as any)).toBe(false);
    });

    it("should return false for empty string", () => {
      expect(EmailValidator.validate("")).toBe(false);
    });

    it("should return false for strings with only whitespace", () => {
      expect(EmailValidator.validate("   ")).toBe(false);
    });

    it("should return false for emails starting with dot", () => {
      expect(EmailValidator.validate(".test@example.com")).toBe(false);
    });

    it("should return false for emails ending with dot", () => {
      expect(EmailValidator.validate("test@example.com.")).toBe(false);
    });

    it("should return false for emails with consecutive dots", () => {
      expect(EmailValidator.validate("test..test@example.com")).toBe(false);
      expect(EmailValidator.validate("test@example..com")).toBe(false);
    });

    it("should return false for emails without domain dot", () => {
      expect(EmailValidator.validate("test@example")).toBe(false);
      expect(EmailValidator.validate("test@examplecom")).toBe(false);
    });

    it("should return false for emails with invalid characters", () => {
      expect(EmailValidator.validate("test @example.com")).toBe(false);
      expect(EmailValidator.validate("test@exam ple.com")).toBe(false);
    });

    it("should handle edge cases with special characters in local part", () => {
      // Valid special characters in local part
      expect(EmailValidator.validate("user+tag@example.com")).toBe(true);
      expect(EmailValidator.validate("user_name@example.com")).toBe(true);
      expect(EmailValidator.validate("user.name@example.com")).toBe(true);
      expect(EmailValidator.validate("user-name@example.com")).toBe(true);
    });

    it("should validate emails with various TLDs", () => {
      expect(EmailValidator.validate("test@example.org")).toBe(true);
      expect(EmailValidator.validate("test@example.net")).toBe(true);
      expect(EmailValidator.validate("test@example.io")).toBe(true);
      expect(EmailValidator.validate("test@example.co.uk")).toBe(true);
      expect(EmailValidator.validate("test@example.com.au")).toBe(true);
    });

    it("should return false for non-string types", () => {
      expect(EmailValidator.validate(123 as any)).toBe(false);
      expect(EmailValidator.validate({} as any)).toBe(false);
      expect(EmailValidator.validate([] as any)).toBe(false);
      expect(EmailValidator.validate(true as any)).toBe(false);
    });

    it("should handle emails with subdomains", () => {
      expect(EmailValidator.validate("test@mail.example.com")).toBe(true);
      expect(EmailValidator.validate("test@sub.domain.example.com")).toBe(true);
    });

    it("should return false for emails with invalid domain format", () => {
      expect(EmailValidator.validate("test@.example.com")).toBe(false);
      expect(EmailValidator.validate("test@example.")).toBe(false);
    });
  });
});
