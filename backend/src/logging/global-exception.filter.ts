import {
    ArgumentsHost,
    Catch,
    ExceptionFilter,
    HttpException,
    HttpStatus,
    Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { isLogSkipped } from './logger.config.js';

type LoggedRequest = Request & {
    user?: { id?: unknown };
};

/**
 * Safety net for every unhandled error: logs it once (error for 5xx,
 * warn for expected 4xx client errors) with the full stack trace, then
 * preserves Nest's default response shape so the API contract is
 * unchanged. Without this, non-HTTP exceptions would only exist as an
 * unstructured framework printout in ELK.
 *
 * NOTE: pino only merges the first object argument, so structured
 * fields are passed as the object first and the message second.
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
    private readonly logger = new Logger(GlobalExceptionFilter.name);

    catch(exception: unknown, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const req = ctx.getRequest<LoggedRequest>();
        const res = ctx.getResponse<Response>();

        const isHttpException = exception instanceof HttpException;
        const status = isHttpException
            ? exception.getStatus()
            : HttpStatus.INTERNAL_SERVER_ERROR;
        const message =
            exception instanceof Error
                ? exception.message
                : 'Internal server error';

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
        if (isHttpException) {
            fields.response = sanitizeResponse(exception.getResponse());
        }
        // The full stack trace only for server errors — client errors
        // are expected traffic, not incidents.
        if (status >= 500) {
            fields.err = exception;
        }

        // Services that already logged this failure and rethrew the
        // exception via markLogged() — skip the duplicate line.
        if (!isLogSkipped(exception)) {
            const logMessage = `Request failed: ${message}`;
            if (status >= 500) {
                this.logger.error(fields, logMessage);
            } else {
                this.logger.warn(fields, logMessage);
            }
        }

        if (res.headersSent) return;

        if (isHttpException) {
            res.status(status).json(exception.getResponse());
        } else {
            res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
                statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
                message: 'Internal server error',
            });
        }
    }
}

/** Keep only the safe, generic parts of an error response body. */
function sanitizeResponse(response: unknown): unknown {
    if (typeof response === 'string') return response;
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
