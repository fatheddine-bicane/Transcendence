import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { refresh_token_status } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
    let service: AuthService;
    let findUniqueMock: ReturnType<typeof vi.fn>;
    let updateManyMock: ReturnType<typeof vi.fn>;
    let updateMock: ReturnType<typeof vi.fn>;
    let createMock: ReturnType<typeof vi.fn>;
    let verifyMock: ReturnType<typeof vi.fn>;
    let signAsyncMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        findUniqueMock = vi.fn();
        updateManyMock = vi.fn();
        updateMock = vi.fn();
        createMock = vi.fn();
        verifyMock = vi.fn();
        signAsyncMock = vi.fn();

        const prisma = {
            refresh_tokens: {
                findUnique: findUniqueMock,
                updateMany: updateManyMock,
                update: updateMock,
                create: createMock,
            },
        } as unknown as PrismaService;

        const jwtService = {
            verify: verifyMock,
            signAsync: signAsyncMock,
        } as unknown as JwtService;

        service = new AuthService(prisma, jwtService);
    });

    describe('logout', () => {
        const jti = '00000000-0000-4000-8000-000000000001';
        const family = '00000000-0000-4000-8000-000000000002';

        it('verifies the refresh token and revokes its entire token family', async () => {
            verifyMock.mockReturnValue({
                jti,
                sub: '42',
                user_type: UserType.COUNSELOR,
                family,
            });
            findUniqueMock.mockResolvedValue({ family });

            await service.logout('encoded-refresh-token');

            expect(verifyMock).toHaveBeenCalledWith('encoded-refresh-token');
            expect(findUniqueMock).toHaveBeenCalledWith({
                where: { jti },
                select: { family: true },
            });
            expect(updateManyMock).toHaveBeenCalledWith({
                where: { family },
                data: { status: refresh_token_status.REVOKED },
            });
        });

        it('throws UnauthorizedException when JWT verification fails or jti is missing', async () => {
            verifyMock.mockImplementationOnce(() => {
                throw new Error('invalid signature');
            });

            await expect(service.logout('bad-token')).rejects.toThrow(
                UnauthorizedException,
            );
            expect(findUniqueMock).not.toHaveBeenCalled();

            verifyMock.mockReturnValueOnce({
                sub: '42',
                user_type: UserType.PATIENT,
            });

            await expect(
                service.logout('access-token-in-cookie'),
            ).rejects.toThrow(UnauthorizedException);
            expect(findUniqueMock).not.toHaveBeenCalled();
        });

        it('throws UnauthorizedException when the refresh token record does not exist in DB', async () => {
            verifyMock.mockReturnValue({
                jti,
                sub: '42',
                user_type: UserType.PATIENT,
                family,
            });
            findUniqueMock.mockResolvedValue(null);

            await expect(service.logout('missing-in-db')).rejects.toThrow(
                UnauthorizedException,
            );
            expect(updateManyMock).not.toHaveBeenCalled();
        });
    });

    describe('refresh token cookies', () => {
        it('sets refreshToken cookie scoped to /auth so both /auth/refresh and /auth/logout receive it', () => {
            const cookieMock = vi.fn();
            const res = { cookie: cookieMock } as unknown as Response;

            service.setRefreshTokenCookie(res, 'jwt-refresh');

            expect(cookieMock).toHaveBeenCalledWith(
                'refreshToken',
                'jwt-refresh',
                expect.objectContaining({
                    httpOnly: true,
                    sameSite: 'strict',
                    path: '/auth',
                }),
            );
        });

        it('clears refreshToken cookie using the matching /auth path', () => {
            const clearCookieMock = vi.fn();
            const res = { clearCookie: clearCookieMock } as unknown as Response;

            service.clearRefreshTokenCookie(res);

            expect(clearCookieMock).toHaveBeenCalledWith(
                'refreshToken',
                expect.objectContaining({
                    httpOnly: true,
                    sameSite: 'strict',
                    path: '/auth',
                }),
            );
        });
    });
});
