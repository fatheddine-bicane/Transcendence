import {
    BadRequestException,
    ConflictException,
    HttpStatus,
    UnauthorizedException,
} from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { ProblemJsonService } from './problem-json.service.js';

class MockResponse {
    statusCode = 200;
    headersSent = false;
    headers: Record<string, string> = {};
    jsonBody: unknown;

    status(code: number) {
        this.statusCode = code;
        return this;
    }

    setHeader(name: string, value: string) {
        this.headers[name] = value;
        return this;
    }

    json(body: unknown) {
        this.jsonBody = body;
        return this;
    }
}

describe('ProblemJsonService', () => {
    const service = new ProblemJsonService();

    describe('resolveException', () => {
        it.each(['ar', 'en', 'es', 'fr'] as const)(
            'resolves localized ERROR_MESSAGES objects in %s',
            (lang) => {
                const exception = new ConflictException(
                    ERROR_MESSAGES.SLOT.TIME_CONFLICT,
                );

                expect(service.resolveException(exception, lang)).toEqual({
                    isHttpException: true,
                    status: HttpStatus.CONFLICT,
                    title: 'Conflict',
                    detail: ERROR_MESSAGES.SLOT.TIME_CONFLICT[lang],
                });
            },
        );

        it('defaults to English when lang is omitted and resolves ValidationPipe arrays', () => {
            const localized = new ConflictException(
                ERROR_MESSAGES.APPOINTMENT.NOT_FOUND,
            );
            expect(service.resolveException(localized).detail).toBe(
                ERROR_MESSAGES.APPOINTMENT.NOT_FOUND.en,
            );

            const validation = new BadRequestException([
                'email must be an email',
                'password is required',
            ]);
            expect(service.resolveException(validation, 'en')).toEqual({
                isHttpException: true,
                status: HttpStatus.BAD_REQUEST,
                title: 'Bad Request',
                detail: 'email must be an email',
                errors: ['email must be an email', 'password is required'],
            });
        });

        it('handles default Nest HttpExceptions and localizes masked 500 details', () => {
            expect(
                service.resolveException(new UnauthorizedException(), 'fr'),
            ).toEqual({
                isHttpException: true,
                status: HttpStatus.UNAUTHORIZED,
                title: 'Unauthorized',
                detail: 'Unauthorized',
            });

            expect(
                service.resolveException(
                    new Error('Database connection failed'),
                    'fr',
                ),
            ).toEqual({
                isHttpException: false,
                status: HttpStatus.INTERNAL_SERVER_ERROR,
                title: 'Internal Server Error',
                detail: ERROR_MESSAGES.SERVER.INTERNAL_ERROR.fr,
            });

            expect(service.resolveException('unexpected string', 'es')).toEqual(
                {
                    isHttpException: false,
                    status: HttpStatus.INTERNAL_SERVER_ERROR,
                    title: 'Internal Server Error',
                    detail: ERROR_MESSAGES.SERVER.INTERNAL_ERROR.es,
                },
            );
        });
    });

    describe('sendProblemResponse', () => {
        it('sets application/problem+json Content-Type and writes the RFC 9457 payload', () => {
            const res = new MockResponse();

            service.sendProblemResponse({
                res: res as never,
                title: 'Bad Request',
                status: HttpStatus.BAD_REQUEST,
                detail: 'email must be an email',
                instance: '/auth/sign-up',
                errors: ['email must be an email'],
            });

            expect(res.statusCode).toBe(HttpStatus.BAD_REQUEST);
            expect(res.headers['Content-Type']).toBe(
                'application/problem+json',
            );
            expect(res.jsonBody).toEqual({
                type: 'about:blank',
                title: 'Bad Request',
                status: HttpStatus.BAD_REQUEST,
                detail: 'email must be an email',
                instance: '/auth/sign-up',
                reason: null,
                errors: ['email must be an email'],
            });
        });

        it('returns early without writing when headersSent is true', () => {
            const res = new MockResponse();
            res.headersSent = true;

            service.sendProblemResponse({
                res: res as never,
                title: 'Internal Server Error',
                status: HttpStatus.INTERNAL_SERVER_ERROR,
                detail: 'Internal server error',
                instance: '/slots',
            });

            expect(res.jsonBody).toBeUndefined();
        });
    });
});
