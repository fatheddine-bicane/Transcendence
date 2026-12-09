import {
    ConflictException,
    HttpStatus,
    InternalServerErrorException,
    Logger,
} from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { markLogged } from '../common/logger/logger.config.js';
import { ProblemJsonService } from '../problem-json/problem-json.service.js';
import { GlobalExceptionFilter } from './global-exception.filter.js';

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

function createHost(req: Record<string, unknown>, res: MockResponse) {
    return {
        switchToHttp: () => ({
            getRequest: () => req,
            getResponse: () => res,
        }),
    } as never;
}

describe('GlobalExceptionFilter', () => {
    const filter = new GlobalExceptionFilter(new ProblemJsonService());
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

    it('resolves localized message via req.user.lang, logs it, and sends application/problem+json', () => {
        const res = new MockResponse();
        const req = {
            method: 'POST',
            path: '/slots',
            user: { id: 9, lang: 'es' },
        };

        filter.catch(
            new ConflictException(ERROR_MESSAGES.SLOT.TIME_CONFLICT),
            createHost(req, res),
        );

        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(warnSpy.mock.calls[0][0]).toMatchObject({
            status_code: HttpStatus.CONFLICT,
            method: 'POST',
            path: '/slots',
            user_id: 9,
        });
        expect(warnSpy.mock.calls[0][1]).toBe(
            `Request failed: ${ERROR_MESSAGES.SLOT.TIME_CONFLICT.es}`,
        );
        expect(res.statusCode).toBe(HttpStatus.CONFLICT);
        expect(res.headers['Content-Type']).toBe('application/problem+json');
        expect(res.jsonBody).toEqual({
            type: 'about:blank',
            title: 'Conflict',
            status: HttpStatus.CONFLICT,
            detail: ERROR_MESSAGES.SLOT.TIME_CONFLICT.es,
            instance: '/slots',
        });
    });

    it('skips duplicate logs on markLogged exceptions and falls back to en if req.user is missing', () => {
        const res = new MockResponse();
        const req = { method: 'POST', url: '/auth/sign-in?ref=1' };

        filter.catch(
            markLogged(
                new InternalServerErrorException(ERROR_MESSAGES.DB.UNEXPECTED),
            ),
            createHost(req, res),
        );

        expect(errorSpy).not.toHaveBeenCalled();
        expect(warnSpy).not.toHaveBeenCalled();
        expect(res.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
        expect(res.headers['Content-Type']).toBe('application/problem+json');
        expect(res.jsonBody).toEqual({
            type: 'about:blank',
            title: 'Internal Server Error',
            status: HttpStatus.INTERNAL_SERVER_ERROR,
            detail: ERROR_MESSAGES.DB.UNEXPECTED.en,
            instance: '/auth/sign-in',
        });
    });
});
