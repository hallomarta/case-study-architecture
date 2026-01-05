import { getDataSource } from "./src/typeormconfig";

let dataSourceInitialized = false;

export const setupTestDB = async () => {
  if (!dataSourceInitialized) {
    const dataSource = await getDataSource();
    await dataSource.initialize();

    // Drop all tables for a fresh schema every run
    if (process.env.NODE_ENV === "test") {
      await dataSource.dropDatabase(); // optional
      await dataSource.synchronize();
    }

    dataSourceInitialized = true;
  }
};

export const teardownTestDB = async () => {
  const dataSource = await getDataSource();
  if (dataSource.isInitialized) {
    // Truncate all tables safely
    if (process.env.NODE_ENV === "test") {
      await dataSource.query(`TRUNCATE TABLE "user" RESTART IDENTITY CASCADE;`);
    }
    await dataSource.destroy();
  }
};
