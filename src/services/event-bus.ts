import { EventEmitter } from 'node:events';
import { injectable } from 'inversify';

/**
 * Auth event types for audit logging
 */
export type AuthEventType =
    | 'user.registered'
    | 'user.login.success'
    | 'user.login.failed'
    | 'user.logout'
    | 'user.password.reset.requested'
    | 'user.password.reset.completed';

/**
 * Payload for auth events
 */
export interface AuthEventPayload {
    eventType: AuthEventType;
    userId?: string;
    email: string;
    ipAddress?: string;
    userAgent?: string;
    timestamp: Date;
    metadata?: Record<string, unknown>;
}

/**
 * Event handler function type
 */
export type EventHandler = (payload: AuthEventPayload) => void | Promise<void>;

/**
 * EventBus interface for dependency injection
 */
export interface EventBus {
    emit(payload: AuthEventPayload): void;
    on(eventType: AuthEventType | 'auth.*', handler: EventHandler): void;
    off(eventType: AuthEventType | 'auth.*', handler: EventHandler): void;
}

/**
 * EventBus implementation using Node.js EventEmitter.
 * Provides typed event emission and subscription for auth events.
 */
@injectable()
export class EventBusImpl implements EventBus {
    private emitter: EventEmitter;
    private wildcardHandlers: Set<EventHandler>;

    constructor() {
        this.emitter = new EventEmitter();
        this.wildcardHandlers = new Set();
        // Increase max listeners for audit logging (multiple handlers)
        this.emitter.setMaxListeners(20);
    }

    /**
     * Emit an auth event to all registered handlers.
     * Handlers are called asynchronously and errors are logged but don't propagate.
     */
    emit(payload: AuthEventPayload): void {
        // Emit to specific event type listeners
        this.emitter.emit(payload.eventType, payload);

        // Emit to wildcard listeners
        for (const handler of this.wildcardHandlers) {
            try {
                const result = handler(payload);
                // If handler returns a promise, catch any errors
                if (result instanceof Promise) {
                    result.catch((error) => {
                        console.error(
                            `EventBus handler error for ${payload.eventType}:`,
                            error
                        );
                    });
                }
            } catch (error) {
                console.error(
                    `EventBus handler error for ${payload.eventType}:`,
                    error
                );
            }
        }
    }

    /**
     * Register a handler for a specific event type or all auth events ('auth.*').
     */
    on(eventType: AuthEventType | 'auth.*', handler: EventHandler): void {
        if (eventType === 'auth.*') {
            this.wildcardHandlers.add(handler);
        } else {
            this.emitter.on(eventType, handler);
        }
    }

    /**
     * Remove a handler for a specific event type or all auth events.
     */
    off(eventType: AuthEventType | 'auth.*', handler: EventHandler): void {
        if (eventType === 'auth.*') {
            this.wildcardHandlers.delete(handler);
        } else {
            this.emitter.off(eventType, handler);
        }
    }
}
