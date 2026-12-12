import {
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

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
            throw new NotFoundException('Appointment not found');
        }
        const isParticipant =
            appointment.patients.user_id === userId ||
            appointment.counselors.user_id === userId;
        if (!isParticipant) {
            throw new ForbiddenException('You are not part of this session');
        }
        if (requireActiveSession) {
            const now = new Date();
            const isWithinWindow =
                now >= appointment.slots.start_time &&
                now <= appointment.slots.end_time;
            const isLive = appointment.state === 'LIVE';
            if (!isWithinWindow || !isLive) {
                throw new ForbiddenException(
                    'Chat is only available when the session is live',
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
}
