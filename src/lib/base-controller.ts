import { Controller, Get } from '@inversifyjs/http-core';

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
