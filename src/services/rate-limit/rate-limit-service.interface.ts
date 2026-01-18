/**
 * Rate limit service interface
 * Handles rate limiting logic for login attempts
 */
export interface RateLimitService {
  /**
   * Checks if an identifier (email) is currently rate limited
   * @param identifier - The email address to check
   * @throws TooManyRequestsError if the identifier is blocked
   */
  checkRateLimit(identifier: string): Promise<void>;

  /**
   * Records a failed login attempt for an identifier
   * @param identifier - The email address
   */
  recordFailedAttempt(identifier: string): Promise<void>;

  /**
   * Records a successful login attempt and resets the counter
   * @param identifier - The email address
   */
  recordSuccessfulAttempt(identifier: string): Promise<void>;
}
