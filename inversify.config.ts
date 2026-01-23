import { getParametersFromSSM } from "./src/typeormconfig";
import { User } from "./src/entities/user";
import { UserController } from "./src/controllers";
import { Container } from "inversify";
import { UserRepository } from "./src/repositories";
import { PasswordManagerService } from "./src/services";
import { UserService } from "./src/services/user-service";
import { DataSource } from "typeorm";
import dotenv from "dotenv";

dotenv.config();

export const initDependencies = async () => {
  const container = new Container();
  const ssmVars = await getParametersFromSSM(process.env.NODE_ENV);

  const dataSource = new DataSource({
    type: "postgres",
    host: ssmVars["k8s_rds_host"],
    database: ssmVars["k8s_rds_db_name"],
    username: ssmVars["k8s_rds_master_username"],
    password: ssmVars["k8s_rds_master_password"],
    port: Number(process.env.DATABASE_PORT),
    entities: [User],
    synchronize: false,
    dropSchema: false,
  });

  await dataSource.initialize();

  container.bind<DataSource>(DataSource).toConstantValue(dataSource);

  container
    .bind<PasswordManagerService>("PasswordManagerService")
    .to(PasswordManagerService);
  container.bind<UserService>("UserService").to(UserService);

  container.bind<UserRepository>("UserRepository").to(UserRepository);
  container.bind<UserController>(UserController).toSelf();

  return { container, dataSource };
};
