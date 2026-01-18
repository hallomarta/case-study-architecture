import { injectable, inject } from "inversify";
import { LoginAttemptRepository } from "../../repositories/login-attempt";
import { RateLimitService } from "./rate-limit-service.interface";
import { TooManyRequestsError } from "../../common/errors";
import { TYPES, getEnvVar } from "../../common/types";

@injectable()
export class RateLimitServiceImpl implements RateLimitService {
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly blockDurationMs: number;

  constructor(
    @inject(TYPES.LoginAttemptRepository)
    private loginAttemptRepository: LoginAttemptRepository
  ) {
    // Default values: 5 attempts per 15 minutes, block for 1 hour
    this.maxAttempts = parseInt(
      getEnvVar("RATE_LIMIT_MAX_ATTEMPTS") || "5",
      10
    );
    this.windowMs = parseInt(getEnvVar("RATE_LIMIT_WINDOW_MS") || "900000", 10);
    this.blockDurationMs = parseInt(
      getEnvVar("RATE_LIMIT_BLOCK_DURATION_MS") || "3600000",
      10
    );
  }

  /**
   * Checks if an identifier (email) is currently rate limited
   * @param identifier - The email address to check
   * @throws TooManyRequestsError if the identifier is blocked
   */
  async checkRateLimit(identifier: string): Promise<void> {
    const normalizedIdentifier = identifier.trim().toLowerCase();
    const attempt = await this.loginAttemptRepository.findByIdentifier(
      normalizedIdentifier
    );

    if (!attempt) {
      return; // No previous attempts, allow
    }

    // Check if currently blocked
    if (attempt.blockedUntil && attempt.blockedUntil > new Date()) {
      const retryAfter = Math.ceil(
        (attempt.blockedUntil.getTime() - Date.now()) / 1000
      );
      throw new TooManyRequestsError(
        "Too many login attempts. Please try again later.",
        retryAfter
      );
    }

    // If block has expired, reset attempts
    if (attempt.blockedUntil && attempt.blockedUntil <= new Date()) {
      await this.loginAttemptRepository.resetAttempts(normalizedIdentifier);
      return;
    }

    // Check if attempts exceed limit within the window
    const now = new Date();
    const windowStart = new Date(now.getTime() - this.windowMs);

    // If the record was created before the window, reset attempts
    if (attempt.createdAt < windowStart) {
      await this.loginAttemptRepository.resetAttempts(normalizedIdentifier);
      return;
    }

    // If attempts exceed max, block the identifier
    if (attempt.attempts >= this.maxAttempts) {
      const blockedUntil = new Date(now.getTime() + this.blockDurationMs);
      await this.loginAttemptRepository.createOrUpdate(
        normalizedIdentifier,
        attempt.attempts,
        blockedUntil
      );
      const retryAfter = Math.ceil(this.blockDurationMs / 1000);
      throw new TooManyRequestsError(
        "Too many login attempts. Please try again later.",
        retryAfter
      );
    }
  }

  /**
   * Records a failed login attempt for an identifier
   * @param identifier - The email address
   */
  async recordFailedAttempt(identifier: string): Promise<void> {
    const normalizedIdentifier = identifier.trim().toLowerCase();
    const attempt = await this.loginAttemptRepository.findByIdentifier(
      normalizedIdentifier
    );

    const now = new Date();
    const windowStart = new Date(now.getTime() - this.windowMs);

    let currentAttempts = 1;

    if (attempt) {
      // If the record was created before the window, reset attempts
      if (attempt.createdAt < windowStart) {
        currentAttempts = 1;
      } else {
        currentAttempts = attempt.attempts + 1;
      }
    }

    // If attempts exceed max, block the identifier
    let blockedUntil: Date | null = null;
    if (currentAttempts >= this.maxAttempts) {
      blockedUntil = new Date(now.getTime() + this.blockDurationMs);
    }

    await this.loginAttemptRepository.createOrUpdate(
      normalizedIdentifier,
      currentAttempts,
      blockedUntil
    );
  }

  /**
   * Records a successful login attempt and resets the counter
   * @param identifier - The email address
   */
  async recordSuccessfulAttempt(identifier: string): Promise<void> {
    const normalizedIdentifier = identifier.trim().toLowerCase();
    await this.loginAttemptRepository.resetAttempts(normalizedIdentifier);
  }
}
