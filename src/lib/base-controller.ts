import { Controller, Get } from '@inversifyjs/http-core';

/**
 * @swagger
 * /health-check:
 *   get:
 *     summary: Health check endpoint
 *     description: Returns the health status of the service
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Service is up and running
 */
@Controller('/health-check')
export class HealthCheckController {
    @Get('/')
    public healthCheck(): { message: string } {
        return { message: 'Service is up and running' };
    }
}

// Base class for controllers that need common functionality
export abstract class BaseController {
    protected json<T>(data: T, _statusCode?: number): T {
        // In the new framework, returning the data directly is sufficient
        // The framework handles JSON serialization
        return data;
    }
}
