/**
 * Password validation utility
 */
export class PasswordValidator {
  /**
   * Validates password policy:
   * - Minimum 8 characters
   * - At least one uppercase letter
   * - At least one lowercase letter
   * - At least one number
   * @param password - Password to validate
   * @returns true if password meets all requirements, false otherwise
   */
  static validate(password: string): boolean {
    if (password.length < 8) {
      return false;
    }
    if (!/[A-Z]/.test(password)) {
      return false;
    }
    if (!/[a-z]/.test(password)) {
      return false;
    }
    if (!/[0-9]/.test(password)) {
      return false;
    }
    return true;
  }

  /**
   * Gets a descriptive error message for password validation failures
   * @returns Error message describing password requirements
   */
  static getErrorMessage(): string {
    return "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number";
  }
}
