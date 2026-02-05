import { json } from "body-parser";

import "reflect-metadata";
import dotenv from "dotenv";
import { InversifyExpressServer } from "inversify-express-utils";
import "./controllers/user-controller";

import { diContainer } from "../inversify.config";
import { DataSource } from "typeorm";
import { TYPES } from "./lib/types";
import { getDataSource } from "./typeormconfig";

dotenv.config();

(async () => {
    try {
        const dataSource = await getDataSource(); // already initialized inside
        // (no need to call initialize() again)

        // IMPORTANT: bind the SAME token that your constructors inject
        diContainer.bind<DataSource>(TYPES.DataSource).toConstantValue(dataSource);

        const app = new InversifyExpressServer(diContainer, null, {
            rootPath: "/partner-app/api",
        });
        app.setConfig((app) => app.use(json()));

        const server = app.build();
        const PORT = process.env.PORT || 9000;
        server.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
    } catch (err) {
        console.error(err);
    }
})();
