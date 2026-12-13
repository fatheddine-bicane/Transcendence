import { Module } from '@nestjs/common';
import { MailService } from './mail.service.js';
import { MailTokensService } from './mail-tokens.service.js';

@Module({
    providers: [MailService, MailTokensService],
    exports: [MailService, MailTokensService],
})
export class MailModule {}
