import { Module } from '@nestjs/common';
import { CounselorsService } from './counselors.service.js';
import { CounselorsController } from './counselors.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
    imports: [PrismaModule],
    providers: [CounselorsService],
    controllers: [CounselorsController],
})
export class CounselorsModule {}
