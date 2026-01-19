import "reflect-metadata";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import dotenv from "dotenv";
import { InversifyExpressServer } from "inversify-express-utils";

// import { createKafkaClient, Producer, Consumer } from '@marta/eventbus/dist';

import { AppDataSource } from "./typeormconfig";

import { diContainer } from "../inversify.config";
import { Logger, TYPES } from "./lib";
import { swaggerSpec } from "../docs/swagger";
import { errorMiddleware } from "./middleware";
// import { exampleEventHandler } from './events/handlers';
import "./controllers/user-controller";

dotenv.config();

(async () => {
  try {
    // Create Kafka producer and consumer instance
    // const kafkaClient = await createKafkaClient();
    // const producer = new Producer(kafkaClient);
    // const consumer = new Consumer(kafkaClient, 'test-service-group');

    // Subscribe to all the topics the service is interested in
    // await consumer.subscribe([
    //     { topic: 'test-topic', eventHandler: exampleEventHandler },
    // ]);

    // Bind producer instance to the DI container so it can be accessed from anywhere
    // diContainer.bind(TYPES.producer).toConstantValue(producer);

    // DB setup
    await AppDataSource.initialize();
    console.log("Data Source has been initialized");
    diContainer.bind(TYPES.DB).toConstantValue(AppDataSource);
    const logger = diContainer.get<Logger>(Logger);

    // Create app server
    const app = new InversifyExpressServer(diContainer, null, {
      rootPath: "/partner-app/api",
    });
    app.setConfig((app) => {
      app.use(helmet());
      app.use(cors());
      app.use(express.json());
      app.use(express.urlencoded({ extended: true }));

      app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

      app.get("/health", (req, res) => {
        res.status(200).json({
          status: "success",
          message: "Service is healthy",
          timestamp: new Date().toISOString(),
        });
      });
    });

    app.setErrorConfig((app) => {
      app.use(errorMiddleware(logger));
    });

    const server = app.build();

    const PORT = process.env.PORT || 9000;
    server.listen(PORT, () => {
      logger.info(`Server is running on port ${PORT}`);
      logger.info(
        `API Documentation available at http://localhost:${PORT}/api-docs`,
      );
      logger.info(`Health check available at http://localhost:${PORT}/health`);
    });

    process.on("SIGTERM", async () => {
      logger.info("SIGTERM signal received: closing HTTP server");
      await AppDataSource.destroy();
      process.exit(0);
    });

    process.on("SIGINT", async () => {
      logger.info("SIGINT signal received: closing HTTP server");
      await AppDataSource.destroy();
      process.exit(0);
    });
  } catch (err) {
    console.error(err);
    // for docker or PM2
    process.exit(1);
  }
})();
