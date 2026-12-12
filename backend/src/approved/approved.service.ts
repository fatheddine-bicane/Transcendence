import {
    Injectable,
    NotFoundException,
    ConflictException,
    ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { counselors_review_status } from '../generated/prisma/enums.js';

const COUNSELOR_USER_SELECT = {
    select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        created_at: true,
    },
} as const;

@Injectable()
export class ApprovedService {
    constructor(private readonly prisma: PrismaService) {}

    async getPendingCounselors() {
        return this.prisma.counselors.findMany({
            where: { review_status: counselors_review_status.PENDING },
            include: { users: COUNSELOR_USER_SELECT },
            orderBy: { users: { created_at: 'asc' } },
        });
    }

    async getMyReview(userId: number) {
        const review = await this.prisma.counselors.findUnique({
            where: { user_id: userId },
            select: { review_status: true, review_feedback: true },
        });
        if (!review) throw new NotFoundException('Counselor not found');
        return review;
    }

    async getCounselor(counselorId: number) {
        const counselor = await this.prisma.counselors.findUnique({
            where: { id: counselorId },
            include: { users: COUNSELOR_USER_SELECT },
        });
        if (!counselor) throw new NotFoundException('Counselor not found');
        return counselor;
    }

    async reviewCounselor(
        counselorId: number,
        status: counselors_review_status,
        feedback: string,
    ) {
        const trimmedFeedback = feedback.trim();
        const result = await this.prisma.counselors.updateMany({
            where: {
                id: counselorId,
                review_status: counselors_review_status.PENDING,
            },
            data: {
                review_status: status,
                review_feedback: { push: trimmedFeedback },
            },
        });

        if (result.count === 0) {
            const counselor = await this.prisma.counselors.findUnique({
                where: { id: counselorId },
            });
            if (!counselor) throw new NotFoundException('Counselor not found');
            throw new ConflictException('Counselor has already been reviewed');
        }

        return {
            message: 'Counselor reviewed successfully',
            counselorId,
            status,
            feedback: trimmedFeedback,
        };
    }

    async resubmitCounselor(userId: number) {
        const result = await this.prisma.counselors.updateMany({
            where: {
                user_id: userId,
                review_status: counselors_review_status.RESUBMIT,
            },
            data: {
                review_status: counselors_review_status.PENDING,
            },
        });

        if (result.count === 0) {
            const counselor = await this.prisma.counselors.findUnique({
                where: { user_id: userId },
            });
            if (!counselor) {
                throw new NotFoundException('Counselor not found');
            }
            if (counselor.review_status === counselors_review_status.REJECTED) {
                throw new ForbiddenException(
                    'Rejected counselors are permanently suspended and cannot resubmit',
                );
            }
            throw new ConflictException(
                'Counselor is not awaiting resubmission',
            );
        }

        return {
            message: 'Counselor resubmitted successfully',
            status: counselors_review_status.PENDING,
        };
    }
}
