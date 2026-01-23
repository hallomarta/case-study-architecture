import { inject, injectable } from 'inversify';
import { logger } from '../../lib/logger';
import { TYPES } from '../../lib/types';
import type { AuditLogRepository } from '../../repositories/audit-log-repository';
import type { AuthEventPayload, EventBus } from '../../services/event-bus';

/**
 * Audit event handler that logs events to Pino and persists them to the database.
 */
@injectable()
export class AuditEventHandler {
    constructor(
        @inject(TYPES.EventBus) private eventBus: EventBus,
        @inject(TYPES.AuditLogRepository)
        private auditLogRepository: AuditLogRepository
    ) {}

    /**
     * Initialize the handler by registering event listeners
     */
    initialize(): void {
        this.eventBus.on('auth.*', this.handleEvent.bind(this));
        logger.info('Audit event handler initialized');
    }

    /**
     * Handle an auth event by logging to Pino and persisting to database
     */
    private async handleEvent(payload: AuthEventPayload): Promise<void> {
        // Log immediately via Pino
        this.logEvent(payload);

        // Persist to database (fire-and-forget, errors logged but don't propagate)
        try {
            await this.persistEvent(payload);
        } catch (error) {
            logger.error(
                { error, event: payload },
                'Failed to persist audit log'
            );
        }
    }

    /**
     * Log event to Pino at info level
     */
    private logEvent(payload: AuthEventPayload): void {
        const logData = {
            eventType: payload.eventType,
            userId: payload.userId,
            email: payload.email,
            ipAddress: payload.ipAddress,
            timestamp: payload.timestamp.toISOString(),
            ...(payload.metadata && { metadata: payload.metadata }),
        };

        logger.info(logData, `Auth event: ${payload.eventType}`);
    }

    /**
     * Persist event to the audit_logs table
     */
    private async persistEvent(payload: AuthEventPayload): Promise<void> {
        await this.auditLogRepository.create(payload);
    }
}
