import {
  controller,
  httpGet,
  BaseHttpController,
} from "inversify-express-utils";
import { inject } from "inversify";
import { DataSource } from "typeorm";
import { TYPES } from "../common/types";

@controller("/health-check")
export abstract class BaseController extends BaseHttpController {
  constructor(@inject(TYPES.DB) protected dataSource: DataSource) {
    super();
  }

  /**
   * Health check endpoint that verifies service and database connectivity
   * Returns 200 if healthy, 503 if database is disconnected
   */
  @httpGet("/")
  public async healthCheck() {
    try {
      // Check database connectivity by running a simple query
      let databaseStatus = "disconnected";
      if (this.dataSource.isInitialized) {
        try {
          await this.dataSource.query("SELECT 1");
          databaseStatus = "connected";
        } catch (error) {
          databaseStatus = "error";
        }
      }

      const isHealthy = databaseStatus === "connected";

      return this.json(
        {
          status: isHealthy ? "healthy" : "unhealthy",
          database: databaseStatus,
          timestamp: new Date().toISOString(),
        },
        isHealthy ? 200 : 503
      );
    } catch (error) {
      return this.json(
        {
          status: "unhealthy",
          database: "error",
          timestamp: new Date().toISOString(),
          error: "Health check failed",
        },
        503
      );
    }
  }
}
