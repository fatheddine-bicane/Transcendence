import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class CleanCanceledSchedule {
    private readonly logger = new Logger(CleanCanceledSchedule.name);

    constructor(private readonly prisma: PrismaService) {}

    @Cron(CronExpression.EVERY_DAY_AT_1AM)
    async cleanCanceledSlotsAndAppointments(targetDate: Date = new Date()) {
        // delete all appointments whose slots end time has passed
        const appointments = await this.prisma.appointments.deleteMany({
            where: {
                slots: {
                    end_time: { lte: targetDate },
                },
            },
        });

        // delete all slots whose end time has passed
        const slots = await this.prisma.slots.deleteMany({
            where: {
                end_time: { lte: targetDate },
            },
        });

        this.logger.log(
            {
                deleted_appointments: appointments.count,
                deleted_slots: slots.count,
            },
            'Cleaned expired slots and appointments',
        );
    }
}
