import { Module } from '@nestjs/common';
import { ApprovedController } from './approved.controller.js';
import { ApprovedService } from './approved.service.js';

@Module({
    controllers: [ApprovedController],
    providers: [ApprovedService],
})
export class ApprovedModule {}
