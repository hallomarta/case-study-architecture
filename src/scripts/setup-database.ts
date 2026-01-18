import "reflect-metadata";
import dotenv from "dotenv";
import { DataSource } from "typeorm";
import { Client } from "pg";
import { User } from "../entities/user";
import { RefreshToken } from "../entities/refresh-token";
import { LoginAttempt } from "../entities/login-attempt";
import { PasswordResetToken } from "../entities/password-reset-token";
import { getEnvVar } from "../common/types";

dotenv.config();

/**
 * Creates the database if it doesn't exist
 */
async function createDatabaseIfNotExists(): Promise<void> {
  const host = getEnvVar("DATABASE_HOST") || "localhost";
  const port = parseInt(getEnvVar("DATABASE_PORT") || "5432", 10);
  const user = getEnvVar("DATABASE_USER") || "postgres";
  const password = getEnvVar("DATABASE_PASSWORD") || "postgres";
  const databaseName = getEnvVar("DATABASE_NAME") || "case_study_db";

  // Connect to default postgres database to create the target database
  const adminClient = new Client({
    host,
    port,
    user,
    password,
    database: "postgres", // Connect to default database
  });

  try {
    await adminClient.connect();
    console.log("Connected to PostgreSQL server");

    // Check if database exists
    const result = await adminClient.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [databaseName]
    );

    if (result.rows.length === 0) {
      // Database doesn't exist, create it
      await adminClient.query(`CREATE DATABASE ${databaseName}`);
      console.log(`Database '${databaseName}' created successfully`);
    } else {
      console.log(`Database '${databaseName}' already exists`);
    }
  } catch (error) {
    console.error("Error creating database:", error);
    throw error;
  } finally {
    await adminClient.end();
  }
}

/**
 * Initializes the database schema by creating all tables
 */
async function initializeSchema(): Promise<void> {
  const host = getEnvVar("DATABASE_HOST") || "localhost";
  const port = parseInt(getEnvVar("DATABASE_PORT") || "5432", 10);
  const user = getEnvVar("DATABASE_USER") || "postgres";
  const password = getEnvVar("DATABASE_PASSWORD") || "postgres";
  const databaseName = getEnvVar("DATABASE_NAME") || "case_study_db";

  const dataSource = new DataSource({
    type: "postgres",
    host,
    port,
    username: user,
    password,
    database: databaseName,
    entities: [User, RefreshToken, LoginAttempt, PasswordResetToken],
    synchronize: true, // Create tables from entities
    logging: true, // Show SQL queries
  });

  try {
    console.log(`Connecting to database '${databaseName}'...`);
    await dataSource.initialize();
    console.log("Database connection established");

    console.log("Creating tables from entities...");
    // synchronize: true will create tables automatically
    // We just need to ensure the connection is established
    console.log("Tables created successfully!");

    console.log("\nDatabase setup completed successfully!");
    console.log("Created tables:");
    console.log("  - users");
    console.log("  - login_attempts");
    console.log("  - password_reset_tokens");
    console.log("  - refresh_tokens");
  } catch (error) {
    console.error("Error initializing database schema:", error);
    throw error;
  } finally {
    if (dataSource && dataSource.isInitialized) {
      await dataSource.destroy();
      console.log("\nDatabase connection closed");
    }
  }
}

/**
 * Main setup function
 */
async function setupDatabase(): Promise<void> {
  try {
    console.log("Starting database setup...\n");

    // Step 1: Create database if it doesn't exist
    await createDatabaseIfNotExists();

    // Step 2: Initialize schema (create tables)
    await initializeSchema();
  } catch (error) {
    console.error("\nDatabase setup failed:", error);
    process.exit(1);
  }
}

// Run setup if this script is executed directly
if (require.main === module) {
  setupDatabase()
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

export { setupDatabase };
