import { DataSource } from "typeorm";
import { User } from "./entities";
import dotenv from "dotenv";

dotenv.config();

export default async () => {
  const ds = new DataSource({
    type: "postgres",
    host: process.env.DATABASE_HOST!,
    database: process.env.DATABASE_NAME!,
    username: process.env.DATABASE_USER!,
    password: process.env.DATABASE_PASSWORD!,
    port: Number(process.env.DATABASE_PORT),
    entities: [User],
    synchronize: false,
    dropSchema: false,
  });

  await ds.initialize();

  await ds.query(`
        CREATE TABLE IF NOT EXISTS "users" (
            "id" SERIAL PRIMARY KEY,
            "email" VARCHAR(255) UNIQUE NOT NULL,
            "password" VARCHAR(255) NOT NULL,
            "firstName" VARCHAR(100),
            "lastName" VARCHAR(100),
            "createdAt" TIMESTAMP DEFAULT now(),
            "updatedAt" TIMESTAMP DEFAULT now()
        )
    `);

  await ds.query('TRUNCATE TABLE "users" RESTART IDENTITY CASCADE;');

  await ds.destroy();
  console.log("DB Schema initialized for test suite.");
};
