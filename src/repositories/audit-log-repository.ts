import { inject, injectable } from 'inversify';
import type { DataSource, Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log';
import { TYPES } from '../lib/types';
import type { AuthEventPayload } from '../services/event-bus';

export interface AuditLogRepository {
    create(payload: AuthEventPayload): Promise<AuditLog>;
    findByUserId(userId: string, limit?: number): Promise<AuditLog[]>;
    findByEmail(email: string, limit?: number): Promise<AuditLog[]>;
    findByEventType(eventType: string, limit?: number): Promise<AuditLog[]>;
}

@injectable()
export class AuditLogRepositoryImpl implements AuditLogRepository {
    private repository: Repository<AuditLog>;

    constructor(@inject(TYPES.DB) dataSource: DataSource) {
        this.repository = dataSource.getRepository(AuditLog);
    }

    /**
     * Create an audit log entry from an event payload
     */
    async create(payload: AuthEventPayload): Promise<AuditLog> {
        const auditLog = this.repository.create({
            eventType: payload.eventType,
            userId: payload.userId ?? null,
            email: payload.email,
            ipAddress: payload.ipAddress ?? null,
            userAgent: payload.userAgent ?? null,
            metadata: payload.metadata ?? null,
        });

        return this.repository.save(auditLog);
    }

    /**
     * Find audit logs by user ID, ordered by most recent first
     */
    async findByUserId(userId: string, limit = 100): Promise<AuditLog[]> {
        return this.repository.find({
            where: { userId },
            order: { createdAt: 'DESC' },
            take: limit,
        });
    }

    /**
     * Find audit logs by email, ordered by most recent first
     */
    async findByEmail(email: string, limit = 100): Promise<AuditLog[]> {
        return this.repository.find({
            where: { email },
            order: { createdAt: 'DESC' },
            take: limit,
        });
    }

    /**
     * Find audit logs by event type, ordered by most recent first
     */
    async findByEventType(eventType: string, limit = 100): Promise<AuditLog[]> {
        return this.repository.find({
            where: { eventType },
            order: { createdAt: 'DESC' },
            take: limit,
        });
    }
}
