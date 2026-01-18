/**
 * Email validation utility
 */
export class EmailValidator {
  /**
   * Validates email format using basic regex
   * @param email - Email address to validate
   * @returns true if email format is valid, false otherwise
   */
  static validate(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}
