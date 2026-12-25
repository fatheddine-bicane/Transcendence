import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service.js';
import { appointment_state } from '../generated/prisma/enums.js';

@Injectable()
export class AppointmentsSchedule {
    private readonly logger = new Logger(AppointmentsSchedule.name);

    constructor(private readonly prisma: PrismaService) {}

    // @Cron(CronExpression.EVERY_MINUTE)
    async finalizeEndedAppointments(targetDate: Date = new Date()) {
        this.logger.log(
            {
                targetDate,
            },
            'checking appointments',
        );
        const [completed, noShow] = await this.prisma.$transaction([
            this.prisma.appointments.updateMany({
                where: {
                    state: appointment_state.LIVE,
                    slots: {
                        end_time: { lte: targetDate },
                    },
                },
                data: { state: appointment_state.COMPLETED },
            }),
            this.prisma.appointments.updateMany({
                where: {
                    state: appointment_state.PENDING,
                    slots: {
                        end_time: { lte: targetDate },
                    },
                },
                data: { state: appointment_state.NO_SHOW },
            }),
        ]);

        this.logger.log(
            {
                completed_appointments: completed.count,
                no_show_appointments: noShow.count,
            },
            'Finalized ended appointments',
        );

        return {
            completedCount: completed.count,
            noShowCount: noShow.count,
        };
    }
}
