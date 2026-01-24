import type { Logger, QueryRunner } from 'typeorm';
import { logger } from './logger';

/**
 * Custom TypeORM logger that routes all database logs through Pino.
 */
export class PinoTypeOrmLogger implements Logger {
    private readonly isLoggingEnabled: boolean;

    constructor(options?: { logging?: boolean }) {
        this.isLoggingEnabled = options?.logging ?? true;
    }

    logQuery(
        query: string,
        parameters?: unknown[],
        _queryRunner?: QueryRunner
    ): void {
        if (!this.isLoggingEnabled) return;
        // Use debug level to avoid verbose logs; set LOG_LEVEL=debug to see queries
        logger.debug({ query, parameters }, 'SQL Query');
    }

    logQueryError(
        error: string | Error,
        query: string,
        parameters?: unknown[],
        _queryRunner?: QueryRunner
    ): void {
        logger.error({ error, query, parameters }, 'SQL Query Error');
    }

    logQuerySlow(
        time: number,
        query: string,
        parameters?: unknown[],
        _queryRunner?: QueryRunner
    ): void {
        logger.warn({ time, query, parameters }, 'Slow SQL Query');
    }

    logSchemaBuild(message: string, _queryRunner?: QueryRunner): void {
        logger.info({ message }, 'Schema Build');
    }

    logMigration(message: string, _queryRunner?: QueryRunner): void {
        logger.info({ message }, 'Migration');
    }

    log(
        level: 'log' | 'info' | 'warn',
        message: string,
        _queryRunner?: QueryRunner
    ): void {
        switch (level) {
            case 'log':
            case 'info':
                logger.info(message);
                break;
            case 'warn':
                logger.warn(message);
                break;
        }
    }
}
