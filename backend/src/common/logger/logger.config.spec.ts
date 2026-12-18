import {
    BadRequestException,
    ConflictException,
    HttpStatus,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ERROR_MESSAGES } from '../constants/error-messages.js';
import {
    buildExceptionLogFields,
    createLoggerParams,
    isLogSkipped,
    logException,
    markLogged,
    REDACTED_PATHS,
    resolveRequestId,
} from './logger.config.js';

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('resolveRequestId', () => {
    it('reuses a valid incoming id', () => {
        expect(resolveRequestId('test-req-123')).toBe('test-req-123');
        expect(resolveRequestId('ABC_x-y_1')).toBe('ABC_x-y_1');
    });

    it('generates a UUID when the header is missing', () => {
        expect(resolveRequestId(undefined)).toMatch(UUID_PATTERN);
    });

    it('generates a UUID for unsafe or odd values', () => {
        expect(resolveRequestId('has space')).toMatch(UUID_PATTERN);
        expect(resolveRequestId('')).toMatch(UUID_PATTERN);
        expect(resolveRequestId(['a', 'b'])).toMatch(UUID_PATTERN);
        expect(resolveRequestId('a'.repeat(65))).toMatch(UUID_PATTERN);
    });
});

describe('markLogged / isLogSkipped', () => {
    it('flags the same instance without changing its identity', () => {
        const error = new Error('boom');
        const marked = markLogged(error);

        expect(marked).toBe(error);
        expect(isLogSkipped(marked)).toBe(true);
        // Non-enumerable: invisible to serialization and key listing.
        expect(Object.keys(marked)).not.toContain('logSkip');
        expect(JSON.stringify(marked)).not.toContain('logSkip');
    });

    it('returns false for ordinary values', () => {
        expect(isLogSkipped(new Error('boom'))).toBe(false);
        expect(isLogSkipped(null)).toBe(false);
        expect(isLogSkipped(undefined)).toBe(false);
        expect(isLogSkipped('logSkip')).toBe(false);
    });

    it('tolerates primitives without throwing', () => {
        expect(markLogged('x')).toBe('x');
        expect(isLogSkipped('x')).toBe(false);
    });
});

describe('createLoggerParams', () => {
    it('keeps HTTP access logging off and binds only the request id', () => {
        const opts = createLoggerParams({}).pinoHttp as Record<string, unknown>;

        expect(opts.autoLogging).toBe(false);
        expect(opts.quietReqLogger).toBe(true);
        expect(opts.customAttributeKeys).toEqual({ reqId: 'request_id' });
        expect(opts.level).toBe('info');
        expect(opts.base).toEqual({ service: 'backend' });
    });

    it('reads level and service name from the environment', () => {
        const opts = createLoggerParams({
            LOG_LEVEL: 'debug',
            SERVICE_NAME: 'web',
        }).pinoHttp as Record<string, unknown>;

        expect(opts.level).toBe('debug');
        expect(opts.base).toEqual({ service: 'web' });
    });

    it('redacts credential-looking keys', () => {
        for (const path of ['password', '*.password', 'token', 'cookie']) {
            expect(REDACTED_PATHS).toContain(path);
        }
        const opts = createLoggerParams({}).pinoHttp as Record<string, unknown>;
        expect(opts.redact).toBe(REDACTED_PATHS);
    });
});

describe('buildExceptionLogFields', () => {
    it('builds sanitized client-error fields without stack trace for 4xx HttpExceptions', () => {
        const exception = new BadRequestException({
            statusCode: HttpStatus.BAD_REQUEST,
            message: 'bad input',
            error: 'Bad Request',
            secretToken: 'should-not-appear',
        });

        const fields = buildExceptionLogFields({
            exception,
            isHttpException: true,
            status: HttpStatus.BAD_REQUEST,
            req: {
                method: 'POST',
                url: '/slots?debug=true',
                user: { id: 7 },
            },
        });

        expect(fields).toEqual({
            status_code: HttpStatus.BAD_REQUEST,
            method: 'POST',
            path: '/slots',
            exception_type: 'BadRequestException',
            user_id: 7,
            response: {
                statusCode: HttpStatus.BAD_REQUEST,
                message: 'bad input',
                error: 'Bad Request',
            },
        });
        expect(fields).not.toHaveProperty('err');
    });

    it('logs statusCode and English message for localized ERROR_MESSAGES responses', () => {
        const exception = new ConflictException(
            ERROR_MESSAGES.SLOT.TIME_CONFLICT,
        );

        const fields = buildExceptionLogFields({
            exception,
            isHttpException: true,
            status: HttpStatus.CONFLICT,
            req: { method: 'POST', path: '/slots', user: { id: 3 } },
        });

        expect(fields.response).toEqual({
            statusCode: HttpStatus.CONFLICT,
            message: ERROR_MESSAGES.SLOT.TIME_CONFLICT.en,
        });
    });

    it('attaches err for 5xx errors and handles non-Error values without user_id', () => {
        const fields = buildExceptionLogFields({
            exception: 'raw failure',
            isHttpException: false,
            status: HttpStatus.INTERNAL_SERVER_ERROR,
            req: { method: 'GET', path: '/health' },
        });

        expect(fields).toEqual({
            status_code: HttpStatus.INTERNAL_SERVER_ERROR,
            method: 'GET',
            path: '/health',
            exception_type: 'string',
            err: 'raw failure',
        });
        expect(fields).not.toHaveProperty('user_id');
        expect(fields).not.toHaveProperty('response');
    });
});

describe('logException', () => {
    it('logs 5xx via logger.error and 4xx via logger.warn', () => {
        const logger = { error: vi.fn(), warn: vi.fn() };
        const fields = { status_code: 500 };

        logException({
            logger,
            exception: new Error('db down'),
            status: HttpStatus.INTERNAL_SERVER_ERROR,
            message: 'db down',
            fields,
        });
        expect(logger.error).toHaveBeenCalledWith(
            fields,
            'Request failed: db down',
        );
        expect(logger.warn).not.toHaveBeenCalled();

        logException({
            logger,
            exception: new BadRequestException('bad'),
            status: HttpStatus.BAD_REQUEST,
            message: 'bad',
            fields: { status_code: 400 },
        });
        expect(logger.warn).toHaveBeenCalledWith(
            { status_code: 400 },
            'Request failed: bad',
        );
    });

    it('skips logging when exception is flagged via markLogged', () => {
        const logger = { error: vi.fn(), warn: vi.fn() };

        logException({
            logger,
            exception: markLogged(new Error('already logged')),
            status: HttpStatus.INTERNAL_SERVER_ERROR,
            message: 'already logged',
            fields: {},
        });

        expect(logger.error).not.toHaveBeenCalled();
        expect(logger.warn).not.toHaveBeenCalled();
    });
});
