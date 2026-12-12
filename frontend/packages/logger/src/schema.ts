import { z } from 'zod';

/**
 * Canonical log schema shared by every app (backend, web, internal):
 *
 *   level       error | warn | info | debug        (string)
 *   time        ISO 8601 UTC string
 *   service     app name, e.g. "backend", "web", "web-client"
 *   msg         human-readable event description
 *   request_id  correlation id (x-request-id header, or the validated
 *               client body value on POST /api/logs)
 *   + business fields flat at the top level (slot_id, route, ...)
 *
 * The backend mirrors these values in backend/src/logging/logger.config.ts;
 * keep both in sync when the schema changes.
 */

export const REQUEST_ID_HEADER = 'x-request-id';

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

// Only trust a correlation id that is a plain token; anything else
// (whitespace, oversized, weird chars) is rejected. `preferredValue`
// is the first trusted candidate (the x-request-id header in the
// proxy, the body value on POST /api/logs where sendBeacon cannot
// set headers); `fallbackValue` is a second candidate. Anything
// else gets a fresh UUID.
// Uses the global crypto (Edge/Node/browser) — no Node-only imports.
const REQUEST_ID_PATTERN = /^[A-Za-z0-9-_]{1,64}$/;

export function resolveRequestId(
    preferredValue: string | string[] | null | undefined,
    fallbackValue?: string | null,
): string {
    if (typeof preferredValue === 'string' && REQUEST_ID_PATTERN.test(preferredValue)) {
        return preferredValue;
    }
    if (typeof fallbackValue === 'string' && REQUEST_ID_PATTERN.test(fallbackValue)) {
        return fallbackValue;
    }
    return globalThis.crypto.randomUUID();
}

/** The allowlist for client log events accepted by POST /api/logs. */
export const clientLogEventSchema = z.object({
    level: z.enum(['warn', 'error']),
    msg: z.string().max(500).optional(),
    error_name: z.string().max(100).optional(),
    error_message: z.string().max(1000).optional(),
    stack: z.string().max(8000).optional(),
    route: z.string().max(200).optional(),
    request_id: z.string().max(64).optional(),
});

// Fields that must never end up in a log line, wherever they appear.
export const REDACTED_PATHS = [
    'password',
    'token',
    'secret',
    'authorization',
    'cookie',
    'apiKey',
    'refreshToken',
    '*.password',
    '*.token',
    '*.secret',
    '*.authorization',
    '*.cookie',
    '*.apiKey',
    '*.refreshToken',
];
