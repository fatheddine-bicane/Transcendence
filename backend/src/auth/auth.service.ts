import {
    BadRequestException,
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
import {
    mail_token_purpose,
    refresh_token_status,
} from '../generated/prisma/enums.js';
import { MailService } from '../mail/mail.service.js';
import { MailTokensService } from '../mail/mail-tokens.service.js';
import { WEB_MAIL_LINK_PATHS } from '../mail/mail.types.js';
import { markLogged } from '../common/logger/logger.config.js';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import {
    JWTPair,
    PASSWORD_CHANGE_PURPOSE,
    RefreshTokenPayload,
    type PasswordChangeTokenPayload,
    type SignInResult,
} from './dto/auth.dto.js';
import { RolesService } from '../roles/roles.service.js';
import { UUID } from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import { parseUserIdFromSub } from './utils/jwt.js';
import type { SupportedLanguage } from './utils/locale.js';

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService,
        private readonly roles: RolesService,
        private readonly mailTokens: MailTokensService,
        private readonly mail: MailService,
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
        await this.prisma.$transaction([
            this.prisma.users.update({
                where: { id: userId },
                data: {
                    hashed_password: hashedPassword,
                    must_change_password: false,
                },
            }),
            this.prisma.refresh_tokens.updateMany({
                where: {
                    user_id: userId,
                    status: { not: refresh_token_status.REVOKED },
                },
                data: { status: refresh_token_status.REVOKED },
            }),
        ]);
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
        locale: SupportedLanguage = 'en',
    ): Promise<number> {
        try {
            const hashedPassword = await hash(data.password);

            const userId = await this.prisma.$transaction(async (tx) => {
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

            if (
                userType === UserType.PATIENT ||
                userType === UserType.COUNSELOR
            ) {
                await this.sendConfirmationEmailSafely(userId, locale);
            }

            return userId;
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

    async confirmEmail(rawToken: string): Promise<void> {
        const token = await this.mailTokens.findByRawToken(
            rawToken,
            mail_token_purpose.confirm_email,
        );

        const user = await this.prisma.users.findUnique({
            where: { id: token.userId },
            select: {
                email_verified_at: true,
                patients: { select: { id: true } },
                counselors: { select: { id: true } },
            },
        });

        if (!user || (!user.patients && !user.counselors)) {
            throw new BadRequestException(
                ERROR_MESSAGES.AUTH.INVALID_MAIL_TOKEN,
            );
        }

        // Refresh / reopen of an already-confirmed link should succeed.
        if (user.email_verified_at) {
            return;
        }

        if (
            token.usedAt !== null ||
            token.expiresAt.getTime() <= Date.now()
        ) {
            throw new BadRequestException(
                ERROR_MESSAGES.AUTH.INVALID_MAIL_TOKEN,
            );
        }

        await this.prisma.$transaction(async (tx) => {
            try {
                await this.mailTokens.claim(token.id, tx);
            } catch (error) {
                if (!(error instanceof BadRequestException)) {
                    throw error;
                }
                const current = await tx.users.findUnique({
                    where: { id: token.userId },
                    select: { email_verified_at: true },
                });
                if (current?.email_verified_at) {
                    return;
                }
                throw error;
            }

            await tx.users.update({
                where: { id: token.userId },
                data: { email_verified_at: new Date() },
            });
        });
    }

    async forgotPassword(
        email: string,
        locale: SupportedLanguage = 'en',
    ): Promise<void> {
        const user = await this.prisma.users.findUnique({
            where: { email },
            select: {
                id: true,
                first_name: true,
                email: true,
                hashed_password: true,
                internals: { select: { id: true } },
                patients: { select: { id: true } },
                counselors: { select: { id: true } },
            },
        });

        if (
            !user?.hashed_password ||
            user.internals ||
            (!user.patients && !user.counselors)
        ) {
            return;
        }

        try {
            const rawToken = await this.mailTokens.issueResetPasswordToken(
                user.id,
            );
            const resetUrl = this.mail.buildWebMailLink(
                locale,
                WEB_MAIL_LINK_PATHS.resetPassword,
                rawToken,
            );
            await this.mail.sendPasswordResetEmail({
                to: user.email,
                firstName: user.first_name,
                resetUrl,
                locale,
            });
        } catch (error) {
            this.logger.error(
                { err: error, userId: user.id, email: user.email },
                'Forgot password email failed',
            );
        }
    }

    async resetPasswordWithToken(
        rawToken: string,
        newPassword: string,
    ): Promise<void> {
        const verified = await this.mailTokens.verify(
            rawToken,
            mail_token_purpose.reset_password,
        );

        const user = await this.prisma.users.findUnique({
            where: { id: verified.userId },
            select: {
                patients: { select: { id: true } },
                counselors: { select: { id: true } },
            },
        });

        if (!user || (!user.patients && !user.counselors)) {
            throw new BadRequestException(
                ERROR_MESSAGES.AUTH.INVALID_MAIL_TOKEN,
            );
        }

        const hashedPassword = await hash(newPassword);

        await this.prisma.$transaction(async (tx) => {
            await this.mailTokens.claim(verified.id, tx);
            await tx.users.update({
                where: { id: verified.userId },
                data: {
                    hashed_password: hashedPassword,
                    must_change_password: false,
                },
            });
            await tx.refresh_tokens.updateMany({
                where: {
                    user_id: verified.userId,
                    status: { not: refresh_token_status.REVOKED },
                },
                data: { status: refresh_token_status.REVOKED },
            });
        });
    }

    async resendConfirmation(
        userId: number,
        userType: UserType,
        locale: SupportedLanguage = 'en',
    ): Promise<void> {
        if (userType !== UserType.PATIENT && userType !== UserType.COUNSELOR) {
            return;
        }

        const user = await this.prisma.users.findUnique({
            where: { id: userId },
            select: { email_verified_at: true },
        });
        if (!user || user.email_verified_at) {
            return;
        }

        const onCooldown = await this.mailTokens.isWithinResendCooldown(
            userId,
            mail_token_purpose.confirm_email,
        );
        if (onCooldown) {
            return;
        }

        await this.sendConfirmationEmailSafely(userId, locale);
    }

    async isEmailVerified(
        userId: number,
        userType: UserType,
    ): Promise<boolean> {
        if (userType === UserType.INTERNAL) {
            return true;
        }

        const user = await this.prisma.users.findUnique({
            where: { id: userId },
            select: { email_verified_at: true },
        });
        return user?.email_verified_at != null;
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
                user_id: id,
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

    private async sendConfirmationEmailSafely(
        userId: number,
        locale: SupportedLanguage,
    ): Promise<void> {
        try {
            const user = await this.prisma.users.findUnique({
                where: { id: userId },
                select: {
                    email: true,
                    first_name: true,
                    email_verified_at: true,
                    patients: { select: { id: true } },
                    counselors: { select: { id: true } },
                },
            });
            if (
                !user ||
                user.email_verified_at ||
                (!user.patients && !user.counselors)
            ) {
                return;
            }

            const rawToken =
                await this.mailTokens.issueConfirmEmailToken(userId);
            const confirmUrl = this.mail.buildWebMailLink(
                locale,
                WEB_MAIL_LINK_PATHS.confirmEmail,
                rawToken,
            );
            await this.mail.sendConfirmEmail({
                to: user.email,
                firstName: user.first_name,
                confirmUrl,
                locale,
            });
        } catch (error) {
            this.logger.error(
                { err: error, userId },
                'Confirmation email failed',
            );
        }
    }
}
