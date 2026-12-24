import { ConflictException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MailService } from '../mail/mail.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ApprovedService } from './approved.service.js';

const sendMail = vi.hoisted(() => vi.fn());
vi.mock('nodemailer', () => ({
    default: { createTransport: () => ({ sendMail }) },
}));

describe('Counselor review notifications', () => {
    const users = { email: 'counselor@example.com', first_name: 'Sam' };

    function setup() {
        const counselors = {
            updateManyAndReturn: vi.fn().mockResolvedValue([{ users }]),
            findUnique: vi.fn(),
        };
        const service = new ApprovedService(
            { counselors } as unknown as PrismaService,
            new MailService(new ConfigService()),
        );
        return { service, counselors };
    }

    afterEach(() => {
        sendMail.mockReset();
        vi.restoreAllMocks();
    });

    it.each([
        ['APPROVED', 'approved'],
        ['REJECTED', 'rejected'],
        ['RESUBMIT', 'changes requested'],
    ] as const)(
        'emails the saved feedback for %s',
        async (status, decision) => {
            const { service, counselors } = setup();
            await service.reviewCounselor(7, status, '  Review feedback.  ');
            expect(counselors.updateManyAndReturn).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: 7, review_status: 'PENDING' },
                    data: {
                        review_status: status,
                        review_feedback: { push: 'Review feedback.' },
                    },
                }),
            );
            expect(sendMail).toHaveBeenCalledTimes(1);
            expect(sendMail).toHaveBeenCalledWith(
                expect.objectContaining({
                    to: users.email,
                    text: expect.stringContaining(
                        'Decision: ' + decision + '.',
                    ),
                }),
            );
            expect(sendMail.mock.calls[0][0].text).toContain(
                'Reviewer feedback:\nReview feedback.',
            );
        },
    );

    it('does not send another email for an already reviewed application', async () => {
        const { service, counselors } = setup();
        counselors.updateManyAndReturn.mockResolvedValue([]);
        counselors.findUnique.mockResolvedValue({ review_status: 'APPROVED' });
        await expect(
            service.reviewCounselor(7, 'REJECTED', 'Late review'),
        ).rejects.toThrow(ConflictException);
        expect(sendMail).not.toHaveBeenCalled();
    });

    it('keeps the saved decision and omits private details from delivery warnings', async () => {
        const { service } = setup();
        const warn = vi
            .spyOn(Logger.prototype, 'warn')
            .mockImplementation(() => {});
        sendMail.mockRejectedValueOnce(
            new Error('Unable to deliver to ' + users.email),
        );
        await expect(
            service.reviewCounselor(7, 'APPROVED', 'Welcome'),
        ).resolves.toMatchObject({
            counselorId: 7,
            status: 'APPROVED',
            feedback: 'Welcome',
        });
        expect(warn).toHaveBeenCalledWith(
            { counselorId: 7 },
            'Failed to send counselor review email',
        );
    });
});
