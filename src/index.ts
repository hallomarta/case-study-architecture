import "reflect-metadata";
import { json } from "body-parser";
import { InversifyExpressServer } from "inversify-express-utils";
import { initDependencies } from "../inversify.config";
import dotenv from "dotenv";

dotenv.config();

export const createApp = async () => {
  const { container, dataSource } = await initDependencies();

  const server = new InversifyExpressServer(container, null, {
    rootPath: "/partner-app/api",
  });
  server.setConfig((app) => {
    app.use(json());
  });

  const app = server.build();

  if (process.env.NODE_ENV !== "test") {
    const PORT = process.env.PORT;
    app.listen(PORT, () => console.log(`Server on ${PORT}`));
  }
  return app;
};

createApp();
