import type { LogLevel } from './schema.js';

export type { LogLevel };

/**
 * Browser-safe logger mirroring the shared schema:
 *
 * - every line is written to the console as a structured object;
 * - `warn`/`error` events are batched and shipped to the server with
 *   `navigator.sendBeacon` (see POST /api/logs), which survives page
 *   unload and `error.tsx` crashes;
 * - never throws: a logger must not break the page it reports on.
 */

export interface ClientLogEvent {
    level: LogLevel;
    time: string;
    msg?: string;
    request_id?: string;
    [key: string]: unknown;
}

export interface ClientLogger {
    debug(fieldsOrMessage: Record<string, unknown> | string, message?: string): void;
    info(fieldsOrMessage: Record<string, unknown> | string, message?: string): void;
    warn(fieldsOrMessage: Record<string, unknown> | string, message?: string): void;
    error(fieldsOrMessage: Record<string, unknown> | string, message?: string): void;
    flush(): void;
}

interface CreateClientLoggerOptions {
    /** Endpoint that re-emits events through the server logger. */
    endpoint?: string;
    /** Supplies the current page's correlation id, when one is known. */
    requestId?: () => string | undefined;
}

const SENSITIVE_KEY = /password|token|secret|authorization|cookie|api[-_]?key/i;
const MAX_BATCH_SIZE = 20;

const CONSOLE_BY_LEVEL: Record<LogLevel, (event: ClientLogEvent) => void> = {
    debug: (event) => console.debug(event),
    info: (event) => console.info(event),
    warn: (event) => console.warn(event),
    error: (event) => console.error(event),
};

function redactFields(fields: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(Object.entries(fields).filter(([key]) => !SENSITIVE_KEY.test(key)));
}

function normalizeArgs(
    fieldsOrMessage: Record<string, unknown> | string,
    message?: string,
): { fields: Record<string, unknown>; msg?: string } {
    if (typeof fieldsOrMessage === 'string') {
        return { fields: {}, msg: fieldsOrMessage };
    }
    return {
        fields: redactFields(fieldsOrMessage ?? {}),
        msg: typeof message === 'string' ? message : undefined,
    };
}

export function createClientLogger(options: CreateClientLoggerOptions = {}): ClientLogger {
    const endpoint = options.endpoint ?? '/api/logs';
    const queue: ClientLogEvent[] = [];

    function flush() {
        if (queue.length === 0) return;
        const batch = queue.splice(0, queue.length);
        try {
            if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
                navigator.sendBeacon(
                    endpoint,
                    new Blob([JSON.stringify(batch)], {
                        type: 'application/json',
                    }),
                );
            }
        } catch {
            // Fire-and-forget by design.
        }
    }

    // Ship on page unload so crash logs from error boundaries get out.
    if (typeof document !== 'undefined') {
        document.addEventListener(
            'visibilitychange',
            () => {
                if (document.visibilityState === 'hidden') flush();
            },
            { passive: true },
        );
        window.addEventListener('pagehide', flush, { passive: true });
    }

    function log(
        level: LogLevel,
        fieldsOrMessage: Record<string, unknown> | string,
        message?: string,
    ) {
        try {
            const { fields, msg } = normalizeArgs(fieldsOrMessage, message);
            const requestId = options.requestId?.();
            const event: ClientLogEvent = {
                level,
                time: new Date().toISOString(),
                ...fields,
                ...(msg !== undefined ? { msg } : {}),
                ...(requestId ? { request_id: requestId } : {}),
            };

            CONSOLE_BY_LEVEL[level](event);

            if (level === 'warn' || level === 'error') {
                queue.push(event);
                if (queue.length >= MAX_BATCH_SIZE) flush();
            }
        } catch {
            // A logger must never break the page it reports on.
        }
    }

    return {
        debug: (fieldsOrMessage, message) => log('debug', fieldsOrMessage, message),
        info: (fieldsOrMessage, message) => log('info', fieldsOrMessage, message),
        warn: (fieldsOrMessage, message) => log('warn', fieldsOrMessage, message),
        error: (fieldsOrMessage, message) => log('error', fieldsOrMessage, message),
        flush,
    };
}
