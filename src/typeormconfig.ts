import { PostgresConnectionOptions } from "typeorm/driver/postgres/PostgresConnectionOptions";
import { DataSource } from "typeorm";

export const AppDataSource = new DataSource({
    type: "postgres",
    host: process.env.DATABASE_HOST || "localhost",
    port: parseInt(process.env.DATABASE_PORT || "5432", 10),
    username: process.env.DATABASE_USER || "postgres",
    password: process.env.DATABASE_PASSWORD || "postgres",
    database: process.env.DATABASE_NAME || "case_study_db",
    synchronize: true, // Set to false in production
    logging: false,
    entities: [__dirname + "/entities/**/*.{js,ts}"],
    migrations: [__dirname + "/migrations/**/*.{js,ts}"],
    subscribers: [__dirname + "/subscribers/**/*.{js,ts}"],
} as PostgresConnectionOptions);

export const getDataSource = async (): Promise<DataSource> => {
    console.log("getDataSource called");
    console.log("Current DB config:", {
        AppDataSource,
    });

    if (!AppDataSource.isInitialized) {
        await AppDataSource.initialize();
    }
    return AppDataSource;
};
