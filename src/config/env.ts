import dotenv from 'dotenv';
import { z } from 'zod';

// Load .env file BEFORE validation runs
// This ensures env vars are available when this module is imported
dotenv.config();

/**
 * Environment variable schema with validation and defaults.
 * This ensures all required vars are present at startup and provides type safety.
 */
const envSchema = z.object({
    // Node environment
    NODE_ENV: z
        .enum(['development', 'production', 'test'])
        .default('development'),

    // Server
    PORT: z.coerce.number().int().positive().default(9000),

    // Database - required in production, has defaults for development
    DATABASE_HOST: z.string().min(1).default('localhost'),
    DATABASE_PORT: z.coerce.number().int().positive().default(5432),
    DATABASE_NAME: z.string().min(1).default('case_study_db'),
    DATABASE_USER: z.string().min(1).default('postgres'),
    DATABASE_PASSWORD: z.string().min(1).default('your_password'),

    // JWT - JWT_SECRET is REQUIRED and must not be the default in production
    JWT_SECRET: z
        .string()
        .min(32, 'JWT_SECRET must be at least 32 characters for security'),
    JWT_EXPIRES_IN: z.coerce.number().int().positive().default(3600), // 1 hour
    JWT_REFRESH_EXPIRES_IN: z.coerce.number().int().positive().default(604800), // 7 days

    // CORS
    CORS_ORIGIN: z.string().default('*'),

    // SMTP / Email
    SMTP_HOST: z.string().default('localhost'),
    SMTP_PORT: z.coerce.number().int().positive().default(1025),
    SMTP_FROM: z.string().email().default('noreply@example.com'),
    APP_URL: z.string().url().default('http://localhost:9000'),

    // Rate Limiting
    RATE_LIMIT_WINDOW_MS: z.coerce
        .number()
        .int()
        .nonnegative()
        .default(15 * 60 * 1000), // 15 minutes
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().nonnegative().default(5),

    // Logging
    LOG_LEVEL: z
        .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
        .default('info'),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates environment variables and returns a typed config object.
 * Throws an error with details if validation fails.
 */
function validateEnv(): Env {
    const result = envSchema.safeParse(process.env);

    if (!result.success) {
        const errors = result.error.format();
        const errorMessages = Object.entries(errors)
            .filter(([key]) => key !== '_errors')
            .map(([key, value]) => {
                const messages =
                    typeof value === 'object' && '_errors' in value
                        ? (value._errors as string[])
                        : [];
                return `  ${key}: ${messages.join(', ')}`;
            })
            .join('\n');

        throw new Error(
            `Environment validation failed:\n${errorMessages}\n\nCheck your .env file or environment variables.`
        );
    }

    const config = result.data;

    // Additional production-specific validations
    if (config.NODE_ENV === 'production') {
        if (config.JWT_SECRET === 'default-secret-change-me') {
            throw new Error(
                'JWT_SECRET must be changed from default in production'
            );
        }
        if (config.DATABASE_PASSWORD === 'your_password') {
            throw new Error(
                'DATABASE_PASSWORD must be changed from default in production'
            );
        }
    }

    return config;
}

/**
 * Validated and typed environment configuration.
 * Access config values through this object instead of process.env.
 *
 * @example
 * import { env } from './config/env';
 * const port = env.PORT; // number, not string | undefined
 */
export const env = validateEnv();

// Derived convenience properties
export const isProduction = env.NODE_ENV === 'production';
export const isDevelopment = env.NODE_ENV === 'development';
export const isTest = env.NODE_ENV === 'test';
