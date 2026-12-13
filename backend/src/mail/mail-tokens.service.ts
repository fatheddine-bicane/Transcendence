import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { mail_token_purpose } from '../generated/prisma/enums.js';
import { generateMailToken, hashMailToken } from './utils.js';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';

const CONFIRM_EMAIL_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_PASSWORD_TTL_MS = 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

type VerifiedMailToken = {
    id: number;
    userId: number;
    purpose: mail_token_purpose;
};

@Injectable()
export class MailTokensService {
    constructor(private readonly prisma: PrismaService) {}

    async issueConfirmEmailToken(userId: number) {
        return this.issue(
            userId,
            mail_token_purpose.confirm_email,
            CONFIRM_EMAIL_TTL_MS,
        );
    }

    async issueResetPasswordToken(userId: number) {
        return this.issue(
            userId,
            mail_token_purpose.reset_password,
            RESET_PASSWORD_TTL_MS,
        );
    }

    async verify(rawToken: string, expectedPurpose: mail_token_purpose) {
        const tokenHash = hashMailToken(rawToken);
        const row = await this.prisma.mail_tokens.findUnique({
            where: { token_hash: tokenHash },
            select: {
                id: true,
                user_id: true,
                purpose: true,
                expires_at: true,
                used_at: true,
            },
        });

        if (
            !row ||
            row.purpose !== expectedPurpose ||
            row.used_at !== null ||
            row.expires_at.getTime() <= Date.now()
        ) {
            throw new BadRequestException(
                ERROR_MESSAGES.AUTH.INVALID_MAIL_TOKEN,
            );
        }

        return {
            id: row.id,
            userId: row.user_id,
            purpose: row.purpose,
        } satisfies VerifiedMailToken;
    }

    async markUsed(tokenId: number): Promise<void> {
        await this.prisma.mail_tokens.update({
            where: { id: tokenId },
            data: { used_at: new Date() },
        });
    }

    async isWithinResendCooldown(
        userId: number,
        purpose: typeof mail_token_purpose.confirm_email,
    ): Promise<boolean> {
        const since = new Date(Date.now() - RESEND_COOLDOWN_MS);
        const recent = await this.prisma.mail_tokens.findFirst({
            where: {
                user_id: userId,
                purpose,
                created_at: { gt: since },
            },
            select: { id: true },
        });
        return recent !== null;
    }

    private async issue(
        userId: number,
        purpose: mail_token_purpose,
        ttlMs: number,
    ): Promise<string> {
        const { raw, hash } = generateMailToken();
        const expiresAt = new Date(Date.now() + ttlMs);
        const now = new Date();

        await this.prisma.$transaction([
            this.prisma.mail_tokens.updateMany({
                where: {
                    user_id: userId,
                    purpose,
                    used_at: null,
                },
                data: { used_at: now },
            }),
            this.prisma.mail_tokens.create({
                data: {
                    user_id: userId,
                    purpose,
                    token_hash: hash,
                    expires_at: expiresAt,
                },
            }),
        ]);

        return raw;
    }
}

export {
    CONFIRM_EMAIL_TTL_MS,
    RESET_PASSWORD_TTL_MS,
    RESEND_COOLDOWN_MS,
    type VerifiedMailToken,
};
