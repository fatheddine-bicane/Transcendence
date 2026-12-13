import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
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

type FoundMailToken = VerifiedMailToken & {
    usedAt: Date | null;
    expiresAt: Date;
};

type MailTokensClient = Prisma.TransactionClient | PrismaService;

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

    /**
     * Resolve a raw token for a purpose without requiring it to be unused.
     * Callers decide how to treat used/expired rows (e.g. confirm idempotency).
     */
    async findByRawToken(
        rawToken: string,
        expectedPurpose: mail_token_purpose,
    ): Promise<FoundMailToken> {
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

        if (!row || row.purpose !== expectedPurpose) {
            throw new BadRequestException(
                ERROR_MESSAGES.AUTH.INVALID_MAIL_TOKEN,
            );
        }

        return {
            id: row.id,
            userId: row.user_id,
            purpose: row.purpose,
            usedAt: row.used_at,
            expiresAt: row.expires_at,
        };
    }

    /**
     * Read-only check that the token exists, matches purpose, and is unused.
     * Call {@link claim} in the same DB transaction as the side effect so
     * concurrent requests cannot both apply the token.
     */
    async verify(rawToken: string, expectedPurpose: mail_token_purpose) {
        const row = await this.findByRawToken(rawToken, expectedPurpose);

        if (
            row.usedAt !== null ||
            row.expiresAt.getTime() <= Date.now()
        ) {
            throw new BadRequestException(
                ERROR_MESSAGES.AUTH.INVALID_MAIL_TOKEN,
            );
        }

        return {
            id: row.id,
            userId: row.userId,
            purpose: row.purpose,
        } satisfies VerifiedMailToken;
    }

    /**
     * Atomically mark a verified token used (`used_at IS NULL` CAS).
     * Only one concurrent caller succeeds; losers get INVALID_MAIL_TOKEN.
     */
    async claim(
        tokenId: number,
        client: MailTokensClient = this.prisma,
    ): Promise<void> {
        const result = await client.mail_tokens.updateMany({
            where: {
                id: tokenId,
                used_at: null,
                expires_at: { gt: new Date() },
            },
            data: { used_at: new Date() },
        });

        if (result.count !== 1) {
            throw new BadRequestException(
                ERROR_MESSAGES.AUTH.INVALID_MAIL_TOKEN,
            );
        }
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
    type FoundMailToken,
    type VerifiedMailToken,
};
