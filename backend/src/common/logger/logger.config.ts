import { HttpException, type Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Params } from 'nestjs-pino';
import type { Options } from 'pino-http';
import pino from 'pino';
import { isLocalizedMessage } from '../constants/error-messages.js';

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

export interface ExceptionLogRequest {
    method?: string;
    path?: string;
    url?: string;
    user?: { id?: unknown };
}

export interface BuildExceptionLogFieldsParams {
    exception: unknown;
    isHttpException: boolean;
    status: number;
    req: ExceptionLogRequest;
}

export interface LogExceptionParams {
    logger: Pick<Logger, 'error' | 'warn'>;
    exception: unknown;
    status: number;
    message: string;
    fields: Record<string, unknown>;
}

export const REQUEST_ID_HEADER = 'x-request-id';

// Only trust an incoming correlation id that is a plain token; anything
// else (whitespace, oversized, weird chars) is replaced with a fresh UUID.
const REQUEST_ID_PATTERN = /^[A-Za-z0-9-_]{1,64}$/;

// Fields that must never end up in a log line, wherever they appear.
export const REDACTED_PATHS = [
    'password',
    'currentPassword',
    'newPassword',
    'token',
    'secret',
    'authorization',
    'cookie',
    'apiKey',
    'refreshToken',
    '*.password',
    '*.currentPassword',
    '*.newPassword',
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

/** Keep only the safe, generic parts of an error response body. */
function sanitizeResponse(response: unknown, status: number): unknown {
    if (typeof response === 'string') return response;
    if (isLocalizedMessage(response)) {
        return { statusCode: status, message: response.en };
    }
    if (response && typeof response === 'object') {
        const { message, error, statusCode } = response as Record<
            string,
            unknown
        >;
        const sanitized: Record<string, unknown> = {};
        if (statusCode !== undefined) sanitized.statusCode = statusCode;
        if (message !== undefined) sanitized.message = message;
        if (error !== undefined) sanitized.error = error;
        return sanitized;
    }
    return response;
}

/** Composes structured Pino log fields for an exception without leaking unsafe fields. */
export function buildExceptionLogFields({
    exception,
    isHttpException,
    status,
    req,
}: BuildExceptionLogFieldsParams): Record<string, unknown> {
    const fields: Record<string, unknown> = {
        status_code: status,
        method: req.method,
        path: req.path ?? req.url?.split('?')[0],
        exception_type:
            exception instanceof Error ? exception.name : typeof exception,
    };

    if (req.user?.id !== undefined) {
        fields.user_id = req.user.id;
    }
    if (isHttpException && exception instanceof HttpException) {
        fields.response = sanitizeResponse(exception.getResponse(), status);
    }

    // The full stack trace only for server errors — client errors
    // are expected traffic, not incidents.
    if (status >= 500) {
        fields.err = exception;
    }

    return fields;
}

/**
 * Logs an exception once at `error` (5xx) or `warn` (4xx) level,
 * skipping exceptions already flagged with `markLogged()`.
 */
export function logException({
    logger,
    exception,
    status,
    message,
    fields,
}: LogExceptionParams): void {
    if (isLogSkipped(exception)) return;

    const logMessage = `Request failed: ${message}`;
    if (status >= 500) {
        logger.error(fields, logMessage);
    } else {
        logger.warn(fields, logMessage);
    }
}
