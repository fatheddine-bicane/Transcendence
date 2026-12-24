import { Module } from '@nestjs/common';
import { AppointmentsService } from './appointments.service.js';
import { AppointmentsController } from './appointments.controller.js';
import { AppointmentsSchedule } from './appointments.schedule.js';
import { GoogleMeetService } from './google-meet.service.js';
import { MailModule } from '../mail/mail.module.js';

@Module({
    imports: [MailModule],
    controllers: [AppointmentsController],
    providers: [AppointmentsService, AppointmentsSchedule, GoogleMeetService],
})
export class AppointmentsModule {}
