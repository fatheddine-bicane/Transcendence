/**
 * Canonical log schema shared by every app (backend, web, internal):
 *
 *   level       error | warn | info | debug        (string)
 *   time        ISO 8601 UTC string
 *   service     app name, e.g. "backend", "web", "web-client"
 *   msg         human-readable event description
 *   request_id  correlation id (x-request-id header value)
 *   + business fields flat at the top level (slot_id, route, ...)
 *
 * The backend mirrors these values in backend/src/logging/logger.config.ts;
 * keep both in sync when the schema changes.
 */

export const REQUEST_ID_HEADER = 'x-request-id';

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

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
