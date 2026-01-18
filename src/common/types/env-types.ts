/**
 * Environment variable types
 * Ensures type safety when accessing process.env
 */
export interface EnvironmentVariables {
  PORT?: string;
  JWT_SECRET?: string;
  JWT_EXPIRES_IN?: string;
  JWT_REFRESH_SECRET?: string;
  JWT_REFRESH_EXPIRES_IN?: string;
  DATABASE_HOST?: string;
  DATABASE_PORT?: string;
  DATABASE_USER?: string;
  DATABASE_PASSWORD?: string;
  DATABASE_NAME?: string;
  RATE_LIMIT_MAX_ATTEMPTS?: string;
  RATE_LIMIT_WINDOW_MS?: string;
  RATE_LIMIT_BLOCK_DURATION_MS?: string;
  PASSWORD_RESET_SECRET?: string;
  PASSWORD_RESET_TOKEN_EXPIRES_IN?: string;
  ALLOWED_ORIGINS?: string;
}

/**
 * Type-safe environment variable accessor
 */
export function getEnvVar(key: keyof EnvironmentVariables): string | undefined {
  return process.env[key];
}

/**
 * Get required environment variable or throw error
 */
export function getRequiredEnvVar(key: keyof EnvironmentVariables): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`${key} environment variable is not set`);
  }
  return value;
}

/**
 * Validates that all required environment variables are set
 * Throws an error with details about missing variables if any are missing
 */
export function validateEnvironment(): void {
  const required: Array<keyof EnvironmentVariables> = [
    "JWT_SECRET",
    "JWT_REFRESH_SECRET",
    "PASSWORD_RESET_SECRET",
    "DATABASE_PASSWORD",
  ];

  const missing: string[] = [];

  for (const key of required) {
    const value = getEnvVar(key);
    if (!value || value.trim().length === 0) {
      missing.push(key);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
  }

  // Validate JWT secrets are strong enough
  const jwtSecret = getEnvVar("JWT_SECRET");
  if (jwtSecret && jwtSecret.length < 32) {
    throw new Error(
      "JWT_SECRET must be at least 32 characters long for security"
    );
  }

  const refreshSecret = getEnvVar("JWT_REFRESH_SECRET");
  if (refreshSecret && refreshSecret.length < 32) {
    throw new Error(
      "JWT_REFRESH_SECRET must be at least 32 characters long for security"
    );
  }

  const resetSecret = getEnvVar("PASSWORD_RESET_SECRET");
  if (resetSecret && resetSecret.length < 32) {
    throw new Error(
      "PASSWORD_RESET_SECRET must be at least 32 characters long for security"
    );
  }
}
