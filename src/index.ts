import { json } from "body-parser";

import "reflect-metadata";
import dotenv from "dotenv";
import { InversifyExpressServer } from "inversify-express-utils";

import { diContainer } from "../inversify.config";
import { errorHandler } from "./lib/middlewares/error-handler";
import { getEnvVar } from "./common/types";

dotenv.config();

(async (): Promise<void> => {
  try {
    const app = new InversifyExpressServer(diContainer, null, {
      rootPath: "/partner-app/api",
    });
    app.setConfig((app): void => {
      app.use(json());
    });

    app.setErrorConfig((app): void => {
      app.use(errorHandler);
    });

    const server = app.build();

    const PORT: number = parseInt(getEnvVar("PORT") || "9000", 10);

    server.listen(PORT, (): void => {
      console.log(`Server listening on port ${PORT}`);
    });
  } catch (err: unknown) {
    console.error(err);
  }
})();
