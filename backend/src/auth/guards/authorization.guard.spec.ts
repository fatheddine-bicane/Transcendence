import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_MESSAGES } from '../../common/constants/error-messages.js';
import {
    PERMISSIONS_KEY,
    USER_TYPE_KEY,
} from '../decorators/auth.decorator.js';
import { Permission } from '../constants/permissions.js';
import { UserType } from '../enums/user-type.enum.js';
import { AuthorizationGuard } from './authorization.guard.js';

function expectForbidden(run: () => unknown) {
    try {
        run();
        expect.unreachable('expected ForbiddenException');
    } catch (error) {
        expect(error).toBeInstanceOf(ForbiddenException);
        expect((error as ForbiddenException).getResponse()).toEqual(
            ERROR_MESSAGES.AUTH.FORBIDDEN,
        );
    }
}

function createExecutionContext(
    request: Record<string, unknown>,
): ExecutionContext {
    return {
        getType: () => 'http',
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
            getRequest: () => request,
        }),
    } as unknown as ExecutionContext;
}

describe('AuthorizationGuard', () => {
    let guard: AuthorizationGuard;
    let reflector: Reflector;

    beforeEach(() => {
        reflector = {
            getAllAndOverride: vi.fn(),
        } as unknown as Reflector;
        guard = new AuthorizationGuard(reflector);
    });

    function mockMetadata(
        userTypes: unknown,
        permissions: unknown = undefined,
    ) {
        vi.mocked(reflector.getAllAndOverride).mockImplementation((key) => {
            if (key === USER_TYPE_KEY) return userTypes as never;
            if (key === PERMISSIONS_KEY) return permissions as never;
            return undefined as never;
        });
    }

    it('forbids access when RequiredUserTypes is missing', () => {
        mockMetadata(undefined);

        expectForbidden(() =>
            guard.canActivate(
                createExecutionContext({
                    user: {
                        id: 1,
                        userType: UserType.PATIENT,
                        role: 'patient',
                        roleId: 1,
                        permissions: [],
                    },
                }),
            ),
        );
        expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
            USER_TYPE_KEY,
            [expect.anything(), expect.anything()],
        );
    });

    it('allows any authenticated user when RequiredUserTypes has no args', () => {
        mockMetadata([]);

        expect(
            guard.canActivate(
                createExecutionContext({
                    user: {
                        id: 1,
                        userType: UserType.INTERNAL,
                        role: 'staff',
                        roleId: 2,
                        permissions: [],
                    },
                }),
            ),
        ).toBe(true);
    });

    it('allows users whose type is listed', () => {
        mockMetadata([UserType.INTERNAL, UserType.COUNSELOR]);

        expect(
            guard.canActivate(
                createExecutionContext({
                    user: {
                        id: 7,
                        userType: UserType.COUNSELOR,
                        role: 'counselor',
                        roleId: 3,
                        permissions: [],
                    },
                }),
            ),
        ).toBe(true);
    });

    it('forbids users whose type is not listed', () => {
        mockMetadata([UserType.INTERNAL]);

        expectForbidden(() =>
            guard.canActivate(
                createExecutionContext({
                    user: {
                        id: 3,
                        userType: UserType.PATIENT,
                        role: 'patient',
                        roleId: 1,
                        permissions: [],
                    },
                }),
            ),
        );
    });

    it('allows users that have all required permissions', () => {
        mockMetadata([], [Permission.USERS_READ, Permission.ROLES_READ]);

        expect(
            guard.canActivate(
                createExecutionContext({
                    user: {
                        id: 1,
                        userType: UserType.INTERNAL,
                        role: 'admin',
                        roleId: 1,
                        permissions: [
                            Permission.USERS_READ,
                            Permission.ROLES_READ,
                            Permission.USERS_DELETE,
                        ],
                    },
                }),
            ),
        ).toBe(true);
    });

    it('forbids users missing any required permission', () => {
        mockMetadata([], [Permission.USERS_READ, Permission.ROLES_UPDATE]);

        expectForbidden(() =>
            guard.canActivate(
                createExecutionContext({
                    user: {
                        id: 1,
                        userType: UserType.INTERNAL,
                        role: 'staff',
                        roleId: 2,
                        permissions: [Permission.USERS_READ],
                    },
                }),
            ),
        );
    });

    it('skips permission checks when RequiredPermissions is absent', () => {
        mockMetadata([UserType.PATIENT], undefined);

        expect(
            guard.canActivate(
                createExecutionContext({
                    user: {
                        id: 9,
                        userType: UserType.PATIENT,
                        role: 'patient',
                        roleId: 5,
                        permissions: [],
                    },
                }),
            ),
        ).toBe(true);
    });
});
