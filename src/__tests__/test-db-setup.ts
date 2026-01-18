import { DataSource } from "typeorm";
import { User } from "../entities/user";
import { RefreshToken } from "../entities/refresh-token";
import { LoginAttempt } from "../entities/login-attempt";
import { PasswordResetToken } from "../entities/password-reset-token";
import { getEnvVar } from "../common/types";

/**
 * Creates a test DataSource for integration tests
 * Uses a separate test database to avoid affecting development data
 */
export async function getTestDataSource(): Promise<DataSource> {
  const password = getEnvVar("DATABASE_PASSWORD");
  const dataSource = new DataSource({
    type: "postgres",
    host: getEnvVar("DATABASE_HOST") || "localhost",
    port: parseInt(getEnvVar("DATABASE_PORT") || "5432", 10),
    username: getEnvVar("DATABASE_USER") || "postgres",
    password: password !== undefined ? password : "postgres", // Default password for tests
    database: getEnvVar("DATABASE_NAME") || "case_study_db_test",
    entities: [User, RefreshToken, LoginAttempt, PasswordResetToken],
    synchronize: true, // Auto-create tables for tests
    dropSchema: false, // Don't drop schema, we'll clean manually
    logging: false, // Disable logging in tests
  });

  if (!dataSource.isInitialized) {
    await dataSource.initialize();
  }

  return dataSource;
}

/**
 * Cleans all data from the test database
 * Deletes all records from all tables
 */
export async function cleanDatabase(dataSource: DataSource): Promise<void> {
  // Delete in order to respect foreign key constraints
  await dataSource.getRepository(PasswordResetToken).delete({});
  await dataSource.getRepository(RefreshToken).delete({});
  await dataSource.getRepository(LoginAttempt).delete({});
  await dataSource.getRepository(User).delete({});
}

/**
 * Closes the database connection
 */
export async function closeDatabase(dataSource: DataSource): Promise<void> {
  if (dataSource && dataSource.isInitialized) {
    await dataSource.destroy();
  }
}
