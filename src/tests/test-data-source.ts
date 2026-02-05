import { DataSource } from "typeorm";
import { User } from "../entities";

export const createTestDataSource = (): DataSource =>
    new DataSource({
        type: "sqlite",
        database: ":memory:",
        synchronize: true,
        dropSchema: true,
        entities: [User],
        logging: false,
    });
