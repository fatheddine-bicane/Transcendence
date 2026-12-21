import { Module } from '@nestjs/common';
import { AppointmentsService } from './appointments.service.js';
import { AppointmentsController } from './appointments.controller.js';
import { GoogleMeetService } from './google-meet.service.js';
import { MailModule } from '../mail/mail.module.js';

@Module({
    imports: [MailModule],
    controllers: [AppointmentsController],
    providers: [AppointmentsService, GoogleMeetService],
})
export class AppointmentsModule {}
