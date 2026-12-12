import {
    Injectable,
    InternalServerErrorException,
    Logger,
    UnauthorizedException,
} from '@nestjs/common';
import { hash, verify } from 'argon2';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { CreateCounselorDto } from '../users/dto/counselor-user.dto.js';
import { CreatePatientDto } from '../users/dto/patient-user.dto.js';
import { CreateInternalDto } from '../users/dto/internal-user.dto.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { refresh_token_status } from '../generated/prisma/enums.js';
import { markLogged } from '../common/logger/logger.config.js';
import { JWTPair, RefreshTokenPayload } from './dto/auth.dto.js';
import { RolesService } from '../roles/roles.service.js';
import { UUID } from 'node:crypto';
import type { CookieOptions, Response } from 'express';

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService,
        private readonly roles: RolesService,
    ) {}

    async signIn(
        email: string,
        password: string,
    ): Promise<{ id: number; userType: UserType }> {
        const user = await this.prisma.users.findUnique({
            where: { email },
            select: {
                id: true,
                hashed_password: true,

                internals: true,
                counselors: true,
                patients: true,
            },
        });

        if (!user) {
            this.logger.warn({ reason: 'user_not_found' }, 'Sign-in failed');
            throw markLogged(new UnauthorizedException());
        }

        // OAuth account dont have a password
        if (!user.hashed_password) {
            this.logger.warn({ reason: 'no_password_set' }, 'Sign-in failed');
            throw markLogged(new UnauthorizedException());
        }

        const match = await verify(user.hashed_password, password);
        if (!match) {
            this.logger.warn({ reason: 'invalid_password' }, 'Sign-in failed');
            throw markLogged(new UnauthorizedException());
        }

        if (user.internals) {
            return { id: user.id, userType: UserType.INTERNAL };
        } else if (user.patients) {
            return { id: user.id, userType: UserType.PATIENT };
        } else {
            return { id: user.id, userType: UserType.COUNSELOR };
        }
    }

    async signUp(
        data: CreateInternalDto | CreateCounselorDto | CreatePatientDto,
        userType: UserType,
    ): Promise<number> {
        try {
            const hashedPassword = await hash(data.password);

            return await this.prisma.$transaction(async (tx) => {
                const user = await tx.users.create({
                    data: {
                        first_name: data.firstName,
                        last_name: data.lastName,
                        email: data.email,
                        hashed_password: hashedPassword,
                        ...this.createUserRelation(userType),
                    },
                    select: { id: true },
                });

                await this.roles.assignDefaultRole(user.id, userType, tx);

                return user.id;
            });
        } catch (error) {
            this.logger.error(
                { err: error, user_type: userType },
                'Failed to sign up user',
            );

            if (
                error instanceof PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                throw markLogged(
                    new UnauthorizedException('Email already in use'),
                );
            } else {
                throw markLogged(new InternalServerErrorException());
            }
        }
    }

    async refreshAccessToken(refreshTokenEncoded: string): Promise<JWTPair> {
        const refreshToken = this.verifyRefreshToken(
            refreshTokenEncoded,
            'Refresh failed',
        );

        const refreshTokenRecord = await this.prisma.refresh_tokens.findUnique({
            where: {
                jti: refreshToken.jti,
            },
            select: {
                family: true,
                status: true,
            },
        });

        if (
            !refreshTokenRecord ||
            refreshTokenRecord.status === refresh_token_status.REVOKED
        ) {
            this.logger.warn(
                { reason: 'refresh_token_revoked_or_missing' },
                'Refresh failed',
            );
            throw markLogged(new UnauthorizedException());
        } else if (refreshTokenRecord.status === refresh_token_status.USED) {
            // A token that was already rotated was presented again —
            // possible token theft, so the whole family is revoked above.
            this.logger.warn(
                { reason: 'refresh_token_reuse' },
                'Refresh failed',
            );
            await this.revokeTokenFamily(refreshTokenRecord.family);

            throw markLogged(new UnauthorizedException());
        }

        const family = refreshTokenRecord.family as UUID;
        const jwtPair = await this.issueJwtTokenPair(
            Number(refreshToken.sub),
            refreshToken.user_type,
            family,
        );

        await this.prisma.refresh_tokens.update({
            where: { jti: refreshToken.jti },
            data: { status: refresh_token_status.USED },
        });

        return jwtPair;
    }

    /**
     * Verifies the presented refresh token and revokes its entire token family.
     */
    async logout(refreshTokenEncoded: string): Promise<void> {
        const refreshToken = this.verifyRefreshToken(
            refreshTokenEncoded,
            'Logout failed',
        );

        const refreshTokenRecord = await this.prisma.refresh_tokens.findUnique({
            where: {
                jti: refreshToken.jti,
            },
            select: {
                family: true,
            },
        });

        if (!refreshTokenRecord) {
            this.logger.warn(
                { reason: 'refresh_token_missing' },
                'Logout failed',
            );
            throw markLogged(new UnauthorizedException());
        }

        await this.revokeTokenFamily(refreshTokenRecord.family);
    }

    async issueJwtTokenPair(
        id: number,
        userType: UserType,
        family: UUID = crypto.randomUUID(),
    ): Promise<JWTPair> {
        const accessTokePayload = { user_type: userType };
        const accessToken = await this.jwtService.signAsync(accessTokePayload, {
            subject: String(id),
        });

        const expirationDate = Math.floor(Date.now() / 1000 + 60 * 60 * 24 * 7);
        const refreshTokenPayload = { family, user_type: userType };
        const jwtId = crypto.randomUUID();
        const refreshToken = await this.jwtService.signAsync(
            refreshTokenPayload,
            {
                jwtid: jwtId,
                expiresIn: expirationDate,
                subject: String(id),
            },
        );

        await this.prisma.refresh_tokens.create({
            data: {
                jti: jwtId,
                family,
                expires_at: new Date(expirationDate * 1000),
            },
        });

        return { accessToken, refreshToken };
    }

    setRefreshTokenCookie(res: Response, refreshToken: string) {
        const expirationDate = Math.floor(Date.now() / 1000 + 60 * 60 * 24 * 7);
        res.cookie('refreshToken', refreshToken, {
            ...this.getRefreshTokenCookieOptions(),
            maxAge: expirationDate,
        });
    }

    clearRefreshTokenCookie(res: Response) {
        res.clearCookie('refreshToken', this.getRefreshTokenCookieOptions());
    }

    private getRefreshTokenCookieOptions(): CookieOptions {
        return {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            path: '/auth',
        };
    }

    private verifyRefreshToken(
        refreshTokenEncoded: string,
        failureMessage: string,
    ): RefreshTokenPayload {
        try {
            const refreshToken =
                this.jwtService.verify<RefreshTokenPayload>(
                    refreshTokenEncoded,
                );
            // Access tokens are signed with the same secret but omit `jti`;
            // rejecting missing `jti` prevents Prisma from throwing on `where: { jti: undefined }`.
            if (!refreshToken.jti) {
                throw new UnauthorizedException();
            }
            return refreshToken;
        } catch {
            this.logger.warn(
                { reason: 'invalid_refresh_token' },
                failureMessage,
            );
            throw markLogged(new UnauthorizedException());
        }
    }

    private async revokeTokenFamily(family: string): Promise<void> {
        await this.prisma.refresh_tokens.updateMany({
            where: { family },
            data: { status: refresh_token_status.REVOKED },
        });
    }

    private createUserRelation(user_type: UserType) {
        switch (user_type) {
            case UserType.INTERNAL:
                return { internals: { create: {} } };

            case UserType.COUNSELOR:
                return { counselors: { create: {} } };

            case UserType.PATIENT:
                return { patients: { create: {} } };
        }
    }
}
