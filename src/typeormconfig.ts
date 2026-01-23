import { SSMClient, GetParametersCommand } from '@aws-sdk/client-ssm';
import dotenv from "dotenv";

dotenv.config();

export const getParametersFromSSM = async (env) => {
  if (env === "local" || env === "test") {
    return {
      k8s_rds_host: process.env.DATABASE_HOST!,
      k8s_rds_db_name: process.env.DATABASE_NAME!,
      k8s_rds_master_username: process.env.DATABASE_USER!,
      k8s_rds_master_password: process.env.DATABASE_PASSWORD!,
    };
  }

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
