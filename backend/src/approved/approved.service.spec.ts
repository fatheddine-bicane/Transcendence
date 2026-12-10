import {
    ConflictException,
    ForbiddenException,
    NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApprovedService } from './approved.service.js';
import { counselors_approved_status } from '../generated/prisma/enums.js';

describe('ApprovedService', () => {
    let service: ApprovedService;
    let prisma: {
        counselors: {
            findMany: ReturnType<typeof vi.fn>;
            findUnique: ReturnType<typeof vi.fn>;
            updateMany: ReturnType<typeof vi.fn>;
        };
    };

    beforeEach(() => {
        prisma = {
            counselors: {
                findMany: vi.fn(),
                findUnique: vi.fn(),
                updateMany: vi.fn(),
            },
        };
        service = new ApprovedService(prisma as any);
    });

    it('lists pending counselors ordered by user creation time', async () => {
        const rows = [{ id: 1, status: counselors_approved_status.PENDING }];
        prisma.counselors.findMany.mockResolvedValue(rows);

        const result = await service.getPendingCounselors();

        expect(result).toEqual(rows);
        expect(prisma.counselors.findMany).toHaveBeenCalledWith({
            where: { status: counselors_approved_status.PENDING },
            include: {
                users: {
                    select: {
                        id: true,
                        first_name: true,
                        last_name: true,
                        email: true,
                        created_at: true,
                    },
                },
            },
            orderBy: { users: { created_at: 'asc' } },
        });
    });

    it('throws NotFoundException when getting a missing counselor', async () => {
        prisma.counselors.findUnique.mockResolvedValue(null);

        await expect(service.getCounselor(99)).rejects.toThrow(
            NotFoundException,
        );
    });

    it('reviews a pending counselor with RESUBMIT and trims feedback', async () => {
        prisma.counselors.updateMany.mockResolvedValue({ count: 1 });

        const result = await service.reviewCounselor(
            5,
            counselors_approved_status.RESUBMIT,
            '  Missing CV  ',
        );

        expect(result).toEqual({
            message: 'Counselor reviewed successfully',
            counselorId: 5,
            status: counselors_approved_status.RESUBMIT,
            feedback: 'Missing CV',
        });
    });

    it('resets a RESUBMIT counselor to PENDING and clears feedback', async () => {
        prisma.counselors.updateMany.mockResolvedValue({ count: 1 });

        const result = await service.resubmitCounselor(42);

        expect(prisma.counselors.updateMany).toHaveBeenCalledWith({
            where: {
                user_id: 42,
                status: counselors_approved_status.RESUBMIT,
            },
            data: {
                status: counselors_approved_status.PENDING,
                feedback: null,
            },
        });
        expect(result).toEqual({
            message: 'Counselor resubmitted successfully',
            status: counselors_approved_status.PENDING,
        });
    });

    it('throws NotFoundException when resubmitting for a missing counselor', async () => {
        prisma.counselors.updateMany.mockResolvedValue({ count: 0 });
        prisma.counselors.findUnique.mockResolvedValue(null);

        await expect(service.resubmitCounselor(42)).rejects.toThrow(
            NotFoundException,
        );
    });

    it('throws ForbiddenException when a permanently rejected counselor tries to resubmit', async () => {
        prisma.counselors.updateMany.mockResolvedValue({ count: 0 });
        prisma.counselors.findUnique.mockResolvedValue({
            id: 1,
            user_id: 42,
            status: counselors_approved_status.REJECTED,
        });

        await expect(service.resubmitCounselor(42)).rejects.toThrow(
            ForbiddenException,
        );
    });

    it('throws ConflictException when resubmitting a pending or approved counselor', async () => {
        prisma.counselors.updateMany.mockResolvedValue({ count: 0 });
        prisma.counselors.findUnique.mockResolvedValue({
            id: 1,
            user_id: 42,
            status: counselors_approved_status.PENDING,
        });

        await expect(service.resubmitCounselor(42)).rejects.toThrow(
            ConflictException,
        );
    });
});
