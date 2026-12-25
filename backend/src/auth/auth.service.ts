import {
    BadRequestException,
    ConflictException,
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
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import {
    UNAUTHORIZED_REASON,
    type UnauthorizedReason,
    withUnauthorizedReason,
} from '../common/constants/unauthorized-reason.js';
import {
    JWTPair,
    PASSWORD_CHANGE_PURPOSE,
    RefreshTokenPayload,
    type AccessTokenPayload,
    type PasswordChangeTokenPayload,
    type SignInResult,
} from './dto/auth.dto.js';
import { RolesService } from '../roles/roles.service.js';
import { UUID } from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import { parseUserIdFromSub } from './utils/jwt.js';

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService,
        private readonly roles: RolesService,
    ) {}

    async signIn(email: string, password: string): Promise<SignInResult> {
        const user = await this.prisma.users.findUnique({
            where: { email },
            select: {
                id: true,
                hashed_password: true,
                must_change_password: true,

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

        if (user.must_change_password) {
            const changePasswordToken = await this.issuePasswordChangeToken(
                user.id,
            );
            return {
                mustChangePassword: true,
                changePasswordToken,
            };
        }

        return {
            id: user.id,
            userType: this.resolveUserType(user),
        };
    }

    async changePassword(token: string, newPassword: string): Promise<void> {
        const payload = this.verifyPasswordChangeToken(token);
        const userId = parseUserIdFromSub(payload.sub);
        if (userId === undefined) {
            throw new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
        }

        const user = await this.prisma.users.findUnique({
            where: { id: userId },
            select: { id: true, must_change_password: true },
        });
        if (!user || !user.must_change_password) {
            this.logger.warn(
                { reason: 'password_change_not_required', userId },
                'Change password failed',
            );
            throw markLogged(
                new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED),
            );
        }

        const hashedPassword = await hash(newPassword);
        await this.prisma.users.update({
            where: { id: userId },
            data: {
                hashed_password: hashedPassword,
                must_change_password: false,
            },
        });
    }

    async updatePassword(
        token: string,
        currentPassword: string,
        newPassword: string,
    ): Promise<void> {
        const userId = this.verifyPasswordUpdateAccessToken(token);
        const user = await this.prisma.users.findUnique({
            where: { id: userId },
            select: { hashed_password: true, must_change_password: true },
        });

        if (!user?.hashed_password || user.must_change_password) {
            throw new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
        }
        if (!(await verify(user.hashed_password, currentPassword))) {
            throw new BadRequestException(
                ERROR_MESSAGES.AUTH.INVALID_CURRENT_PASSWORD,
            );
        }

        const hashedPassword = await hash(newPassword);
        const updated = await this.prisma.users.updateMany({
            where: {
                id: userId,
                hashed_password: user.hashed_password,
                must_change_password: false,
            },
            data: { hashed_password: hashedPassword },
        });
        if (updated.count === 0) {
            throw new ConflictException(
                ERROR_MESSAGES.AUTH.PASSWORD_CHANGE_CONFLICT,
            );
        }
    }

    private verifyPasswordUpdateAccessToken(token: string): number {
        let payload: AccessTokenPayload;
        try {
            payload = this.jwtService.verify<AccessTokenPayload>(token);
        } catch {
            throw new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
        }

        if (
            !payload ||
            typeof payload !== 'object' ||
            typeof payload.sub !== 'string' ||
            !Object.values(UserType).includes(payload.user_type) ||
            'purpose' in payload ||
            'family' in payload ||
            'jti' in payload
        ) {
            throw new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
        }

        const userId = parseUserIdFromSub(payload.sub);
        if (userId === undefined || userId <= 0 || userId > 2_147_483_647) {
            throw new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
        }
        return userId;
    }

    async issuePasswordChangeToken(userId: number): Promise<string> {
        return this.jwtService.signAsync(
            { purpose: PASSWORD_CHANGE_PURPOSE },
            {
                subject: String(userId),
                expiresIn: '15m',
            },
        );
    }

    private verifyPasswordChangeToken(token: string) {
        try {
            const payload =
                this.jwtService.verify<PasswordChangeTokenPayload>(token);
            if (payload.purpose !== PASSWORD_CHANGE_PURPOSE || !payload.sub) {
                throw new UnauthorizedException(
                    ERROR_MESSAGES.AUTH.UNAUTHORIZED,
                );
            }
            return payload;
        } catch (error) {
            if (error instanceof UnauthorizedException) {
                throw error;
            }
            this.logger.warn(
                { reason: 'invalid_password_change_token' },
                'Change password failed',
            );
            throw markLogged(
                new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED),
            );
        }
    }

    async signUp(
        data: CreateInternalDto | CreateCounselorDto | CreatePatientDto,
        userType: UserType,
    ): Promise<number> {
        if (
            userType === UserType.COUNSELOR &&
            (!('gender' in data) || !data.gender)
        ) {
            throw new BadRequestException(
                ERROR_MESSAGES.AUTH.COUNSELOR_GENDER_REQUIRED,
            );
        }
        try {
            const hashedPassword = await hash(data.password);

            return await this.prisma.$transaction(async (tx) => {
                const user = await tx.users.create({
                    data: {
                        first_name: data.firstName,
                        last_name: data.lastName,
                        email: data.email,
                        phone: data.phone,
                        city: data.city,
                        hashed_password: hashedPassword,
                        profile: {
                            create: {
                                gender:
                                    'gender' in data ? data.gender : undefined,
                            },
                        },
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
            UNAUTHORIZED_REASON.INVALID_REFRESH_TOKEN,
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
            throw markLogged(
                withUnauthorizedReason(
                    new UnauthorizedException(),
                    UNAUTHORIZED_REASON.INVALID_REFRESH_TOKEN,
                ),
            );
        } else if (refreshTokenRecord.status === refresh_token_status.USED) {
            // A token that was already rotated was presented again —
            // possible token theft, so the whole family is revoked above.
            this.logger.warn(
                { reason: 'refresh_token_reuse' },
                'Refresh failed',
            );
            await this.revokeTokenFamily(refreshTokenRecord.family);

            throw markLogged(
                withUnauthorizedReason(
                    new UnauthorizedException(),
                    UNAUTHORIZED_REASON.INVALID_REFRESH_TOKEN,
                ),
            );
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
        unauthorizedReason?: UnauthorizedReason,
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
            const exception = markLogged(new UnauthorizedException());
            throw unauthorizedReason
                ? withUnauthorizedReason(exception, unauthorizedReason)
                : exception;
        }
    }

    private async revokeTokenFamily(family: string): Promise<void> {
        await this.prisma.refresh_tokens.updateMany({
            where: { family },
            data: { status: refresh_token_status.REVOKED },
        });
    }

    private resolveUserType(user: {
        internals: unknown;
        patients: unknown;
        counselors: unknown;
    }): UserType {
        if (user.internals) {
            return UserType.INTERNAL;
        }
        if (user.patients) {
            return UserType.PATIENT;
        }
        return UserType.COUNSELOR;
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
