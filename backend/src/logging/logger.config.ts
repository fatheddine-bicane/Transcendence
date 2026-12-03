import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Params } from 'nestjs-pino';
import type { Options } from 'pino-http';
import pino from 'pino';

/**
 * Canonical log schema (shared with the web apps via `frontend/packages/logger`):
 *
 *   level       error | warn | info | debug        (string, via formatter)
 *   time        ISO 8601 UTC string                (pino stdTimeFunctions.isoTime)
 *   service     SERVICE_NAME env, default "backend"
 *   msg         human-readable event description
 *   context     emitting class name (added by @nestjs/common Logger)
 *   request_id  correlation id, bound to request-scoped logs by pino-http
 *   err         { type, message, stack } when logging an exception
 *   + business fields flat at the top level (slot_id, counselor_id, ...)
 *
 *   In development (NODE_ENV=development) output is pino-pretty colored
 *   text with numeric levels instead of the machine-readable form above;
 *   the underlying fields are identical.
 *
 * Logging call convention (pino merges only the FIRST object argument):
 *
 *   logger.log({ slot_id: 42 }, 'Slot created');
 *   logger.error({ err: error, counselor_id: 7 }, 'Failed to create slot');
 *
 * Never use pino-reserved keys for business data (`err`, `req`, `res`,
 * `pid`, `hostname`, `level`, `time`, `msg`) and never log credentials or
 * patient data.
 *
 * Double-logging: when a service logs an error and then rethrows an
 * HttpException, GlobalExceptionFilter would log the request a second
 * time. Mark the exception with `markLogged()` so the filter skips it
 * (the service line already carries the richer context):
 *
 *   this.logger.error({ err: error }, 'Failed to create slot');
 *   throw markLogged(new ConflictException(...));
 */

export interface LogSkipException {
    logSkip?: boolean;
}

export const REQUEST_ID_HEADER = 'x-request-id';

// Only trust an incoming correlation id that is a plain token; anything
// else (whitespace, oversized, weird chars) is replaced with a fresh UUID.
const REQUEST_ID_PATTERN = /^[A-Za-z0-9-_]{1,64}$/;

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

/**
 * Marks an exception as already logged, so GlobalExceptionFilter does
 * not log it a second time. The flag is non-enumerable so it never
 * leaks into a response body or a serialized log field.
 */
export function markLogged<T>(exception: T): T {
    if (exception && typeof exception === 'object') {
        Object.defineProperty(exception, 'logSkip', {
            value: true,
        });
    }
    return exception;
}

export function isLogSkipped(exception: unknown): boolean {
    return (
        !!exception &&
        typeof exception === 'object' &&
        (exception as LogSkipException).logSkip === true
    );
}

export function resolveRequestId(
    headerValue: string | string[] | undefined,
): string {
    if (
        typeof headerValue === 'string' &&
        REQUEST_ID_PATTERN.test(headerValue)
    ) {
        return headerValue;
    }
    return randomUUID();
}

export function createLoggerParams(
    env: NodeJS.ProcessEnv = process.env,
): Params {
    const pinoHttp: Options = {
        // HTTP access logs are owned by the API gateway (planned
        // follow-up). The app emits business/application events only,
        // so pino-http keeps the request context but logs nothing itself.
        autoLogging: false,
        // Bind only the request id to request-scoped logs — never the
        // serialized req object (its headers can carry cookies/tokens).
        quietReqLogger: true,
        customAttributeKeys: { reqId: 'request_id' },
        // Fallback when RequestIdMiddleware did not set req.id (e.g. a
        // route it does not cover).
        genReqId: (req: IncomingMessage) =>
            resolveRequestId(
                req.headers[REQUEST_ID_HEADER] as string | string[] | undefined,
            ),
        level: env.LOG_LEVEL ?? 'info',
        timestamp: pino.stdTimeFunctions.isoTime,
        formatters: {
            level: (label: string) => ({ level: label }),
        },
        base: { service: env.SERVICE_NAME ?? 'backend' },
        redact: REDACTED_PATHS,
    };

    if (env.NODE_ENV === 'development') {
        pinoHttp.transport = {
            target: 'pino-pretty',
            options: {
                colorize: true,
                translateTime: 'SYS:standard',
            },
        };
        delete pinoHttp.timestamp;
        delete pinoHttp.formatters;
    }

    return { pinoHttp };
}
