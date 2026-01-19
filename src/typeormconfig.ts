import { SSMClient, GetParametersCommand } from "@aws-sdk/client-ssm";

import { PostgresConnectionOptions } from "typeorm/driver/postgres/PostgresConnectionOptions";
import { DataSource } from "typeorm";
import { RefreshToken, User } from "./entities";

const getParametersFromSSM = async () => {
  try {
    const ssmClient = new SSMClient({ region: "eu-central-1" });

    const input = {
      Names: [
        "k8s_rds_host",
        "k8s_rds_db_name",
        "k8s_rds_master_username",
        "k8s_rds_master_password",
      ],
      WithDecryption: true,
    };

    const command = new GetParametersCommand(input);

    const response = await ssmClient.send(command);

    const envVars: any = {};

    if (response.Parameters) {
      for (const p of response.Parameters) {
        envVars[p.Name!] = p.Value;
      }
    }

    return envVars;
  } catch (error: any) {
    console.log("Failed to read parameters from SSM with error: ", error);
  }
};

// Configuration for Datasource

export const AppDataSource = new DataSource({
  type: "postgres",
  host: process.env.DATABASE_HOST || "localhost",
  port: parseInt(process.env.DATABASE_PORT || "5432", 10),
  username: process.env.DATABASE_USER || "postgres",
  password: process.env.DATABASE_PASSWORD || "password",
  database: process.env.DATABASE_NAME || "case_study_db",
  synchronize: process.env.NODE_ENV !== "production",
  logging: process.env.NODE_ENV === "development",
  entities: [User, RefreshToken],
  //   migrations: ['src/migrations/**/*.ts'], // for future
  subscribers: [],
});

export async function initializeDatabase(): Promise<DataSource> {
  try {
    await AppDataSource.initialize();
    console.log("Database connection established successfully");
    return AppDataSource;
  } catch (error) {
    console.error("Error during database initialization:", error);
    throw error;
  }
}
