import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailTokensService } from './mail-tokens.service.js';

describe('MailTokensService', () => {
    let service: MailTokensService;
    let updateManyMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        updateManyMock = vi.fn();
        const prisma = {
            mail_tokens: {
                updateMany: updateManyMock,
            },
        } as unknown as PrismaService;

        service = new MailTokensService(prisma);
    });

    describe('claim', () => {
        it('marks an unused unexpired token as used', async () => {
            updateManyMock.mockResolvedValue({ count: 1 });

            await service.claim(42);

            expect(updateManyMock).toHaveBeenCalledWith({
                where: {
                    id: 42,
                    used_at: null,
                    expires_at: { gt: expect.any(Date) },
                },
                data: { used_at: expect.any(Date) },
            });
        });

        it('rejects when another request already claimed the token', async () => {
            updateManyMock.mockResolvedValue({ count: 0 });

            await expect(service.claim(42)).rejects.toEqual(
                new BadRequestException(ERROR_MESSAGES.AUTH.INVALID_MAIL_TOKEN),
            );
        });
    });
});
