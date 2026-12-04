import {
    BadRequestException,
    HttpStatus,
    InternalServerErrorException,
    Logger,
} from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalExceptionFilter } from './global-exception.filter.js';
import { markLogged } from './logger.config.js';

function createHost(req: Record<string, unknown>, res: MockResponse) {
    return {
        switchToHttp: () => ({
            getRequest: () => req,
            getResponse: () => res,
        }),
    } as never;
}

class MockResponse {
    statusCode = 200;
    headersSent = false;
    jsonBody: unknown;

    status(code: number) {
        this.statusCode = code;
        return this;
    }

    json(body: unknown) {
        this.jsonBody = body;
        return this;
    }
}

function createReq(overrides: Record<string, unknown> = {}) {
    return {
        method: 'POST',
        path: '/auth/sign-up',
        headers: {},
        ...overrides,
    };
}

describe('GlobalExceptionFilter', () => {
    const filter = new GlobalExceptionFilter();
    let errorSpy: ReturnType<typeof vi.spyOn>;
    let warnSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        errorSpy = vi
            .spyOn(Logger.prototype, 'error')
            .mockImplementation(() => {});
        warnSpy = vi
            .spyOn(Logger.prototype, 'warn')
            .mockImplementation(() => {});
    });

    afterEach(() => {
        errorSpy.mockRestore();
        warnSpy.mockRestore();
    });

    it('logs 5xx as error with the stack and keeps the response shape', () => {
        const res = new MockResponse();
        const req = createReq();

        filter.catch(new InternalServerErrorException(), createHost(req, res));

        expect(errorSpy).toHaveBeenCalledTimes(1);
        expect(warnSpy).not.toHaveBeenCalled();
        const [fields] = errorSpy.mock.calls[0];
        expect(fields).toMatchObject({
            status_code: HttpStatus.INTERNAL_SERVER_ERROR,
            method: 'POST',
            path: '/auth/sign-up',
            exception_type: 'InternalServerErrorException',
        });
        expect(fields.err).toBeInstanceOf(Error);
        expect(res.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
        expect(res.jsonBody).toEqual({
            statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
            message: 'Internal Server Error',
        });
    });

    it('logs 4xx as warn without a stack', () => {
        const res = new MockResponse();
        const req = createReq();

        filter.catch(
            new BadRequestException('bad input'),
            createHost(req, res),
        );

        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(errorSpy).not.toHaveBeenCalled();
        const [fields] = warnSpy.mock.calls[0];
        expect(fields.status_code).toBe(HttpStatus.BAD_REQUEST);
        expect(fields).not.toHaveProperty('err');
        expect(fields.response).toMatchObject({
            statusCode: HttpStatus.BAD_REQUEST,
        });
        expect(res.statusCode).toBe(HttpStatus.BAD_REQUEST);
    });

    it('skips logging when the exception was marked as already logged', () => {
        const res = new MockResponse();
        const req = createReq();

        filter.catch(
            markLogged(new InternalServerErrorException('already logged')),
            createHost(req, res),
        );

        expect(errorSpy).not.toHaveBeenCalled();
        expect(warnSpy).not.toHaveBeenCalled();
        // The response is still sent.
        expect(res.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    });

    it('maps unknown errors to a 500 with the stack', () => {
        const res = new MockResponse();
        const req = createReq();

        filter.catch(new Error('boom'), createHost(req, res));

        expect(errorSpy).toHaveBeenCalledTimes(1);
        const [fields] = errorSpy.mock.calls[0];
        expect(fields.status_code).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
        expect(fields.err).toBeInstanceOf(Error);
        expect(res.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    });

    it('includes the user id when the request carries one', () => {
        const res = new MockResponse();
        const req = createReq({ user: { id: 7 } });

        filter.catch(
            new BadRequestException('bad input'),
            createHost(req, res),
        );

        const [fields] = warnSpy.mock.calls[0];
        expect(fields.user_id).toBe(7);
    });

    it('does not write a response when headers were already sent', () => {
        const res = new MockResponse();
        res.headersSent = true;
        const req = createReq();

        filter.catch(
            new InternalServerErrorException('boom'),
            createHost(req, res),
        );

        expect(res.jsonBody).toBeUndefined();
    });
});
