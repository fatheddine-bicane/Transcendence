import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_MESSAGES } from '../../common/constants/error-messages.js';
import { PUBLIC_ROUTE_KEY } from '../decorators/auth.decorator.js';
import { UserType } from '../enums/user-type.enum.js';
import { RolesCacheService } from '../roles-cache/roles-cache.service.js';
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

async function expectUnauthorized(run: () => Promise<unknown>) {
    try {
        await run();
        expect.unreachable('expected UnauthorizedException');
    } catch (error) {
        expect(error).toBeInstanceOf(UnauthorizedException);
        expect((error as UnauthorizedException).getResponse()).toEqual(
            ERROR_MESSAGES.AUTH.UNAUTHORIZED,
        );
    }
}

describe('AuthenticationGuard', () => {
    let guard: AuthenticationGuard;
    let reflector: Reflector;
    let jwtService: JwtService;
    let rolesCache: RolesCacheService;

    beforeEach(() => {
        reflector = {
            getAllAndOverride: vi.fn(),
        } as unknown as Reflector;
        jwtService = {
            verify: vi.fn(),
        } as unknown as JwtService;
        rolesCache = {
            getUserRole: vi.fn().mockResolvedValue({
                role: 'patient',
                roleId: 5,
                permissions: ['slots:read'],
            }),
        } as unknown as RolesCacheService;
        guard = new AuthenticationGuard(reflector, jwtService, rolesCache);
    });

    it('allows public routes without a token', async () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(true);

        const request: Record<string, unknown> = {
            headers: {},
            cookies: { lang: 'fr' },
        };

        await expect(
            guard.canActivate(createExecutionContext(request)),
        ).resolves.toBe(true);
        expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
            PUBLIC_ROUTE_KEY,
            [expect.anything(), expect.anything()],
        );
        expect(jwtService.verify).not.toHaveBeenCalled();
        expect(rolesCache.getUserRole).not.toHaveBeenCalled();
        expect(request.user).toBeUndefined();
    });

    it('rejects requests with no Authorization header', async () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);

        await expectUnauthorized(() =>
            guard.canActivate(createExecutionContext({ headers: {} })),
        );
    });

    it('rejects non-Bearer authorization schemes', async () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);

        await expectUnauthorized(() =>
            guard.canActivate(
                createExecutionContext({
                    headers: { authorization: 'Basic abc' },
                }),
            ),
        );
    });

    it('rejects Bearer headers without a token', async () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);

        await expectUnauthorized(() =>
            guard.canActivate(
                createExecutionContext({
                    headers: { authorization: 'Bearer' },
                }),
            ),
        );
    });

    it('attaches the user with role permissions and allows valid access tokens', async () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);
        vi.mocked(jwtService.verify).mockReturnValue({
            sub: '42',
            user_type: UserType.PATIENT,
        } as never);

        const request: Record<string, unknown> = {
            headers: { authorization: 'Bearer valid-token' },
        };

        await expect(
            guard.canActivate(createExecutionContext(request)),
        ).resolves.toBe(true);
        expect(jwtService.verify).toHaveBeenCalledWith('valid-token');
        expect(rolesCache.getUserRole).toHaveBeenCalledWith(42);
        expect(request.user).toEqual({
            id: 42,
            userType: UserType.PATIENT,
            lang: 'en',
            role: 'patient',
            roleId: 5,
            permissions: ['slots:read'],
        });
    });

    it('rejects tokens whose sub claim is not a valid integer user ID', async () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);
        vi.mocked(jwtService.verify).mockReturnValue({
            sub: 'invalid-id',
            user_type: UserType.PATIENT,
        } as never);

        await expectUnauthorized(() =>
            guard.canActivate(
                createExecutionContext({
                    headers: { authorization: 'Bearer valid-token-bad-sub' },
                }),
            ),
        );
        expect(rolesCache.getUserRole).not.toHaveBeenCalled();
    });

    it('rejects invalid or expired tokens', async () => {
        vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);
        vi.mocked(jwtService.verify).mockImplementation(() => {
            throw new Error('jwt expired');
        });

        await expectUnauthorized(() =>
            guard.canActivate(
                createExecutionContext({
                    headers: { authorization: 'Bearer expired-token' },
                }),
            ),
        );
        expect(rolesCache.getUserRole).not.toHaveBeenCalled();
    });

    it.each(['ar', 'en', 'es', 'fr'] as const)(
        'parses supported lang cookie %s onto request.user.lang',
        async (lang) => {
            vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);
            vi.mocked(jwtService.verify).mockReturnValue({
                sub: '42',
                user_type: UserType.PATIENT,
            } as never);

            const request: Record<string, unknown> = {
                headers: { authorization: 'Bearer valid-token' },
                cookies: { lang },
            };

            await expect(
                guard.canActivate(createExecutionContext(request)),
            ).resolves.toBe(true);
            expect(request.user).toEqual({
                id: 42,
                userType: UserType.PATIENT,
                lang,
                role: 'patient',
                roleId: 5,
                permissions: ['slots:read'],
            });
        },
    );

    it.each([undefined, 'de', 'AR', 123])(
        'defaults request.user.lang to en when lang cookie is %s',
        async (rawLang) => {
            vi.mocked(reflector.getAllAndOverride).mockReturnValue(false);
            vi.mocked(jwtService.verify).mockReturnValue({
                sub: '42',
                user_type: UserType.PATIENT,
            } as never);

            const request: Record<string, unknown> =
                rawLang === undefined
                    ? { headers: { authorization: 'Bearer valid-token' } }
                    : {
                          headers: { authorization: 'Bearer valid-token' },
                          cookies: { lang: rawLang },
                      };

            await expect(
                guard.canActivate(createExecutionContext(request)),
            ).resolves.toBe(true);
            expect(request.user).toEqual({
                id: 42,
                userType: UserType.PATIENT,
                lang: 'en',
                role: 'patient',
                roleId: 5,
                permissions: ['slots:read'],
            });
        },
    );
});
