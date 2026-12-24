import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service.js';
import { appointment_state } from '../../generated/prisma/enums.js';

@Injectable()
export class CleanCanceledSchedule {
    private readonly logger = new Logger(CleanCanceledSchedule.name);

    constructor(private readonly prisma: PrismaService) {}

    @Cron(CronExpression.EVERY_DAY_AT_1AM)
    async cleanCanceledSlotsAndAppointments(targetDate: Date = new Date()) {
        // delete past appointments except COMPLETED ones
        const appointments = await this.prisma.appointments.deleteMany({
            where: {
                state: { not: appointment_state.COMPLETED },
                slots: {
                    end_time: { lte: targetDate },
                },
            },
        });

        // delete past slots that are not referenced by any remaining appointment
        const slots = await this.prisma.slots.deleteMany({
            where: {
                end_time: { lte: targetDate },
                appointments: { none: {} },
            },
        });

        this.logger.log(
            {
                deleted_appointments: appointments.count,
                deleted_slots: slots.count,
            },
            'Cleaned expired slots and non-completed appointments',
        );
    }
}
