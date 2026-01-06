import { SSMClient, GetParametersCommand } from "@aws-sdk/client-ssm";
import { DataSource } from "typeorm";
import { User, RefreshToken } from "./entities";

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

const getDataSource = async () => {
  let host, dbName, username, password, port, synchronize;

  if (process.env.NODE_ENV === "local") {
    // use local .env
    host = process.env.DATABASE_HOST;
    dbName = process.env.DATABASE_NAME;
    username = process.env.DATABASE_USER;
    password = process.env.DATABASE_PASSWORD;
    port = Number(process.env.DATABASE_PORT || 5432);
    synchronize = true;
  } else if (process.env.NODE_ENV === "test") {
    host = process.env.TEST_DATABASE_HOST;
    dbName = process.env.TEST_DATABASE_NAME;
    username = process.env.TEST_DATABASE_USER;
    password = process.env.TEST_DATABASE_PASSWORD;
    port = Number(process.env.TEST_DATABASE_PORT || 5432);
    synchronize = true;
  } else {
    // fetch from AWS SSM
    const secrets = await getParametersFromSSM();
    host = secrets.k8s_rds_host;
    dbName = secrets.k8s_rds_db_name;
    username = secrets.k8s_rds_master_username;
    password = secrets.k8s_rds_master_password;
    port = 5432;
    synchronize = false;
  }

  return new DataSource({
    type: "postgres",
    host,
    port,
    username,
    password,
    database: dbName,
    entities: [User, RefreshToken],
    synchronize,
    logging: false,
  });
};

export { getDataSource };
