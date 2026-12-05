import {
    Body,
    Controller,
    Post,
    Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import { RequestUserObject } from '../auth/dto/auth.dto.js';
import { StrictValidationPipe } from '../common/pipes/strict-validation.pipe.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { DocuemntsService } from './docuemnts.service.js';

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
}
