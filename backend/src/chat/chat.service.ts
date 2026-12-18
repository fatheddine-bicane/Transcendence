import {
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';

@Injectable()
export class ChatService {
    constructor(private readonly prisma: PrismaService) {}

    async validateAccess(
        userId: number,
        appointmentId: number,
        requireActiveSession = false,
    ) {
        const appointment = await this.prisma.appointments.findUnique({
            where: { id: appointmentId },
            select: {
                id: true,
                state: true,
                patients: { select: { user_id: true } },
                counselors: { select: { user_id: true } },
                slots: { select: { start_time: true, end_time: true } },
            },
        });
        if (!appointment) {
            throw new NotFoundException(ERROR_MESSAGES.APPOINTMENT.NOT_FOUND);
        }
        const isParticipant =
            appointment.patients.user_id === userId ||
            appointment.counselors.user_id === userId;
        if (!isParticipant) {
            throw new ForbiddenException(ERROR_MESSAGES.CHAT.NOT_PARTICIPANT);
        }
        if (requireActiveSession) {
            const now = new Date();
            const isWithinWindow =
                now >= appointment.slots.start_time &&
                now <= appointment.slots.end_time;
            const isLive = appointment.state === 'LIVE';
            if (!isWithinWindow || !isLive) {
                throw new ForbiddenException(
                    ERROR_MESSAGES.CHAT.SESSION_NOT_LIVE,
                );
            }
        }
        return appointment;
    }

    async createMessage(
        senderId: number,
        appointmentId: number,
        content: string,
    ) {
        await this.validateAccess(senderId, appointmentId, true);
        return this.prisma.message.create({
            data: {
                sender_id: senderId,
                appointment_id: appointmentId,
                content: content.trim(),
            },
            include: {
                sender: {
                    select: { id: true, first_name: true, last_name: true },
                },
            },
        });
    }

    async getMessages(
        userId: number,
        appointmentId: number,
        cursor?: number,
        limit = 30,
    ) {
        await this.validateAccess(userId, appointmentId, false);

        const safeLimit = Math.min(Math.max(limit, 1), 100);

        const rows = await this.prisma.message.findMany({
            where: { appointment_id: appointmentId },
            take: safeLimit + 1,
            ...(cursor && { cursor: { id: cursor }, skip: 1 }),
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            include: {
                sender: {
                    select: { id: true, first_name: true, last_name: true },
                },
            },
        });

        const hasMore = rows.length > safeLimit;
        if (hasMore) {
            rows.pop();
        }

        const messages = rows.reverse();
        return {
            messages,
            nextCursor: hasMore && messages.length > 0 ? messages[0].id : null,
            hasMore,
        };
    }
}
