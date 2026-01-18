/**
 * Email validation utility
 * Uses a more robust regex pattern that validates:
 * - Local part (before @) contains valid characters
 * - Domain part (after @) contains valid domain format
 * - Top-level domain is present and valid
 */
export class EmailValidator {
  /**
   * Validates email format using RFC 5322 compliant regex
   * This regex is more strict than basic validation but still practical:
   * - Requires at least one character before @
   * - Requires valid domain format with at least one dot
   * - Requires top-level domain (2+ characters)
   * - Prevents common invalid formats like test@test or @example.com
   * @param email - Email address to validate
   * @returns true if email format is valid, false otherwise
   */
  static validate(email: string): boolean {
    if (!email || typeof email !== "string") {
      return false;
    }

    // More robust email regex pattern
    // Allows: alphanumeric, dots, hyphens, underscores, plus signs in local part
    // Requires: valid domain with at least one dot and TLD (2+ chars)
    const emailRegex =
      /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

    // Additional checks
    // Email should not start or end with dot, and should not have consecutive dots
    if (email.startsWith(".") || email.endsWith(".") || email.includes("..")) {
      return false;
    }

    // Local part (before @) should not be empty
    const localPart = email.split("@")[0];
    if (!localPart || localPart.length === 0) {
      return false;
    }

    // Domain part (after @) should exist and have at least one dot
    const domainPart = email.split("@")[1];
    if (!domainPart || !domainPart.includes(".")) {
      return false;
    }

    return emailRegex.test(email);
  }
}
