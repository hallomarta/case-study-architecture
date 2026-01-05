import "reflect-metadata";
import { InversifyExpressServer } from "inversify-express-utils";
import { json } from "body-parser";
import dotenv from "dotenv";

import { diContainer } from "../inversify.config";
import { TYPES, errorHandler } from "./lib";
import { getDataSource } from "./typeormconfig";

// IMPORTANT: force controller registration
import "./controllers/user-controller";

dotenv.config();

export async function createTestApp() {
  // Init DB (test DB)
  const dataSource = await getDataSource();
  if (!dataSource.isInitialized) {
    await dataSource.initialize();
  }

  // Bind DB to container (same as prod)
  if (!diContainer.isBound(TYPES.DB)) {
    diContainer.bind(TYPES.DB).toConstantValue(dataSource);
  }

  // Create server
  const server = new InversifyExpressServer(diContainer, null, {
    rootPath: "/partner-app/api",
  });

  server.setConfig((app) => {
    app.use(json());
  });

  const app = server.build();

  // Attach error handler
  app.use(errorHandler);

  return app;
}
