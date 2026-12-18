import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
    REQUEST_ID_HEADER,
    resolveRequestId,
} from '../logger/logger.config.js';

/**
 * Correlation id for every HTTP request:
 * - reuses a valid `x-request-id` header from the caller (e.g. the API
 *   gateway), otherwise generates a UUID;
 * - echoes it back in the `x-request-id` response header so clients and
 *   support can quote it, and so the gateway can join its access logs
 *   with the app logs on `request_id`;
 * - sets `req.id` before pino-http runs, so nestjs-pino's request
 *   context binds it as `request_id` on every log line produced while
 *   handling the request (cron jobs run outside a request and have none).
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
    use(req: Request, res: Response, next: NextFunction) {
        const requestId = resolveRequestId(
            req.headers[REQUEST_ID_HEADER] as string | string[] | undefined,
        );

        const requestWithId = req as Request & { id?: string };
        requestWithId.id = requestId;
        res.setHeader(REQUEST_ID_HEADER, requestId);

        next();
    }
}
