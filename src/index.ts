import { json } from "body-parser";
import cors from "cors";
import express from "express";

import "reflect-metadata";
import dotenv from "dotenv";
import { InversifyExpressServer } from "inversify-express-utils";
import { DataSource } from "typeorm";
import swaggerUi from "swagger-ui-express";

import { diContainer } from "../inversify.config";
import { errorHandler } from "./lib/middlewares/error-handler";
import { getEnvVar, TYPES, validateEnvironment } from "./common/types";
import { User } from "./entities/user";
import { RefreshToken } from "./entities/refresh-token";
import { LoginAttempt } from "./entities/login-attempt";
import { PasswordResetToken } from "./entities/password-reset-token";
import { swaggerSpec } from "./lib/swagger";
import "./controllers/user-controller"; // Import controllers so they get registered

dotenv.config();

/**
 * Initializes TypeORM DataSource and binds it to the DI container
 */
async function initializeDatabase(): Promise<DataSource> {
  const dataSource = new DataSource({
    type: "postgres",
    host: getEnvVar("DATABASE_HOST") || "localhost",
    port: parseInt(getEnvVar("DATABASE_PORT") || "5432", 10),
    username: getEnvVar("DATABASE_USER") || "postgres",
    password: getEnvVar("DATABASE_PASSWORD") || "postgres",
    database: getEnvVar("DATABASE_NAME") || "case_study_db",
    entities: [User, RefreshToken, LoginAttempt, PasswordResetToken],
    synchronize: false, // Use migrations in production
    logging: process.env.NODE_ENV === "development",
  });

  if (!dataSource.isInitialized) {
    await dataSource.initialize();
  }

  // Bind DataSource to DI container
  diContainer.bind<DataSource>(TYPES.DB).toConstantValue(dataSource);

  return dataSource;
}

(async (): Promise<void> => {
  try {
    // Validate environment variables before starting
    validateEnvironment();

    // Initialize database connection before starting server
    await initializeDatabase();

    const app = new InversifyExpressServer(diContainer, null, {
      rootPath: "/api",
    });
    app.setConfig((app): void => {
      app.use(json());
      // CORS configuration
      const allowedOrigins = getEnvVar("ALLOWED_ORIGINS");
      app.use(
        cors({
          origin: allowedOrigins
            ? allowedOrigins.split(",").map((origin) => origin.trim())
            : "*", // Allow all origins in development, restrict in production
          credentials: true,
          methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
          allowedHeaders: ["Content-Type", "Authorization"],
        })
      );
    });

    app.setErrorConfig((app): void => {
      app.use(errorHandler);
    });

    const server = app.build();

    // Swagger UI setup - accessible at /api-docs
    // Set up after server is built to avoid type conflicts
    // Type assertion needed due to swagger-ui-express type incompatibility with inversify-express-utils
    // The middleware functions are compatible at runtime, but TypeScript types don't align
    server.use(
      "/api-docs",
      swaggerUi.serve as unknown as express.RequestHandler,
      swaggerUi.setup(swaggerSpec) as unknown as express.RequestHandler
    );

    const PORT: number = parseInt(getEnvVar("PORT") || "9000", 10);

    server.listen(PORT, (): void => {
      console.log(`Server listening on port ${PORT}`);
    });
  } catch (err: unknown) {
    console.error(err);
    process.exit(1);
  }
})();
