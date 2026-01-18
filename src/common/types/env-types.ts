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
