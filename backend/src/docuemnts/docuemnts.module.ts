import { Module } from '@nestjs/common';
import { S3Module } from '../s3/s3.module.js';
import { DocuemntsController } from './docuemnts.controller.js';
import { DocuemntsService } from './docuemnts.service.js';

@Module({
    imports: [S3Module],
    controllers: [DocuemntsController],
    providers: [DocuemntsService],
})
export class DocuemntsModule {}
