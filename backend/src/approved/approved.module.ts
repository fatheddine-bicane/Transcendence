import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module.js';
import { ApprovedController } from './approved.controller.js';
import { ApprovedService } from './approved.service.js';

@Module({
    imports: [MailModule],
    controllers: [ApprovedController],
    providers: [ApprovedService],
})
export class ApprovedModule {}
