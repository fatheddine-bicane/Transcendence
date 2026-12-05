import {
    Body,
    Controller,
    Delete,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Post,
    Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import { RequestUserObject } from '../auth/dto/auth.dto.js';
import { EmptyBodyDto } from '../common/dto/empty.dto.js';
import { StrictValidationPipe } from '../common/pipes/strict-validation.pipe.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { DocuemntsService } from './docuemnts.service.js';
import { RequestUploadUrlDto } from './dto/request-upload-url.dto.js';

@RequiredUserTypes(UserType.COUNSELOR)
@Controller('documents')
export class DocuemntsController {
    constructor(private readonly docuemntsService: DocuemntsService) {}

    @Post()
    async requestUploadUrl(
        @Body(StrictValidationPipe) body: RequestUploadUrlDto,
        @Req() req: Request & RequestUserObject,
    ) {
        return await this.docuemntsService.requestUploadUrl(body, req.user.id);
    }

    @Post(':fileId/uploaded')
    @HttpCode(HttpStatus.OK)
    async confirmFileUploaded(
        @Param('fileId', ParseIntPipe) fileId: number,
        @Body(StrictValidationPipe) _body: EmptyBodyDto,
        @Req() req: Request & RequestUserObject,
    ) {
        return await this.docuemntsService.confirmFileUploaded(
            fileId,
            req.user.id,
        );
    }

    @RequiredUserTypes(UserType.COUNSELOR, UserType.INTERNAL)
    @Get(':fileId/download')
    async getDownloadUrl(
        @Param('fileId', ParseIntPipe) fileId: number,
        @Body(StrictValidationPipe) _body: EmptyBodyDto,
        @Req() req: Request & RequestUserObject,
    ) {
        return await this.docuemntsService.getDownloadUrl(
            fileId,
            req.user.id,
            req.user.userType,
        );
    }

    @Delete(':fileId')
    async deleteDocument(
        @Param('fileId', ParseIntPipe) fileId: number,
        @Body(StrictValidationPipe) _body: EmptyBodyDto,
        @Req() req: Request & RequestUserObject,
    ) {
        return await this.docuemntsService.deleteDocument(fileId, req.user.id);
    }
}
