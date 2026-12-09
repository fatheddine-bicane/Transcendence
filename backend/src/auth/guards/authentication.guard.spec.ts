import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PUBLIC_ROUTE_KEY } from '../decorators/auth.decorator.js';
import { UserType } from '../enums/user-type.enum.js';
import { AuthenticationGuard } from './authentication.guard.js';

function createExecutionContext(
    request: Record<string, unknown>,
): ExecutionContext {
    return {
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
            getRequest: () => request,
        }),
    } as unknown as ExecutionContext;
}

describe('AuthenticationGuard', () => {
    let guard: AuthenticationGuard;
    let reflector: Reflector;
    let jwtService: JwtService;

    beforeEach(() => {
        reflector = {
            getAllAndOverride: vi.fn(),
        } as unknown as Reflector;
        jwtService = {
            verify: vi.fn(),
        } as unknown as JwtService;
        guard = new AuthenticationGuard(reflector, jwtService);
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    it('allows public routes without a token and resolves lang cookie', () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(true);

        const request: Record<string, unknown> = {
            headers: {},
            cookies: { lang: 'fr' },
        };

        expect(guard.canActivate(createExecutionContext(request))).toBe(true);
        expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
            PUBLIC_ROUTE_KEY,
            [expect.anything(), expect.anything()],
        );
        expect(jwtService.verify).not.toHaveBeenCalled();
        expect(request.lang).toBe('fr');
    });

    it('rejects requests with no Authorization header', () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);

        expect(() =>
            guard.canActivate(createExecutionContext({ headers: {} })),
        ).toThrow(UnauthorizedException);
    });

    it('rejects non-Bearer authorization schemes', () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);

        expect(() =>
            guard.canActivate(
                createExecutionContext({
                    headers: { authorization: 'Basic abc' },
                }),
            ),
        ).toThrow(UnauthorizedException);
    });

    it('rejects Bearer headers without a token', () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);

        expect(() =>
            guard.canActivate(
                createExecutionContext({
                    headers: { authorization: 'Bearer' },
                }),
            ),
        ).toThrow(UnauthorizedException);
    });

    it('attaches the user and allows valid access tokens', () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);
        vi.mocked(jwtService.verify).mockReturnValue({
            sub: '42',
            user_type: UserType.PATIENT,
        } as never);

        const request: Record<string, unknown> = {
            headers: { authorization: 'Bearer valid-token' },
        };

        expect(guard.canActivate(createExecutionContext(request))).toBe(true);
        expect(jwtService.verify).toHaveBeenCalledWith('valid-token');
        expect(request.user).toEqual({
            id: 42,
            userType: UserType.PATIENT,
        });
    });

    it('rejects tokens whose sub claim is not a valid integer user ID', () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);
        vi.mocked(jwtService.verify).mockReturnValue({
            sub: 'invalid-id',
            user_type: UserType.PATIENT,
        } as never);

        expect(() =>
            guard.canActivate(
                createExecutionContext({
                    headers: { authorization: 'Bearer valid-token-bad-sub' },
                }),
            ),
        ).toThrow(UnauthorizedException);
    });

    it('rejects invalid or expired tokens', () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);
        vi.mocked(jwtService.verify).mockImplementation(() => {
            throw new Error('jwt expired');
        });

        expect(() =>
            guard.canActivate(
                createExecutionContext({
                    headers: { authorization: 'Bearer expired-token' },
                }),
            ),
        ).toThrow(UnauthorizedException);
    });

    it.each(['ar', 'en', 'es', 'fr'] as const)(
        'parses supported lang cookie %s onto request.lang',
        (lang) => {
            vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);
            vi.mocked(jwtService.verify).mockReturnValue({
                sub: '42',
                user_type: UserType.PATIENT,
            } as never);

            const request: Record<string, unknown> = {
                headers: { authorization: 'Bearer valid-token' },
                cookies: { lang },
            };

            expect(guard.canActivate(createExecutionContext(request))).toBe(
                true,
            );
            expect(request.lang).toBe(lang);
        },
    );

    it.each([undefined, 'de', 'AR', 123])(
        'defaults request.lang to en when lang cookie is %s',
        (rawLang) => {
            vi.mocked(reflector.getAllAndOverride).mockReturnValue(true);

            const request: Record<string, unknown> =
                rawLang === undefined
                    ? { headers: {} }
                    : { headers: {}, cookies: { lang: rawLang } };

            expect(guard.canActivate(createExecutionContext(request))).toBe(
                true,
            );
            expect(request.lang).toBe('en');
        },
    );

    it('sets request.lang before throwing UnauthorizedException when token is missing', () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);

        const request: Record<string, unknown> = {
            headers: {},
            cookies: { lang: 'es' },
        };

        expect(() =>
            guard.canActivate(createExecutionContext(request)),
        ).toThrow(UnauthorizedException);
        expect(request.lang).toBe('es');
    });
});
