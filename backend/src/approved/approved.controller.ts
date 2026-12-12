import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Req,
    ValidationPipe,
} from '@nestjs/common';

import { ApprovedService } from './approved.service.js';
import { ReviewCounselorDto } from './dto/review-counselor.dto.js';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import type { RequestUserObject } from '../auth/dto/auth.dto.js';
import { UserType } from '../auth/enums/user-type.enum.js';

@Controller('approved')
export class ApprovedController {
    constructor(private readonly approvedService: ApprovedService) {}

    @Get('pending')
    @RequiredUserTypes(UserType.INTERNAL)
    getPendingCounselors() {
        return this.approvedService.getPendingCounselors();
    }

    @Get('me')
    @RequiredUserTypes(UserType.COUNSELOR)
    getMyReview(@Req() req: RequestUserObject) {
        return this.approvedService.getMyReview(req.user.id);
    }

    @Patch('resubmit')
    @RequiredUserTypes(UserType.COUNSELOR)
    resubmitCounselor(@Req() req: RequestUserObject) {
        return this.approvedService.resubmitCounselor(req.user.id);
    }

    @Get(':id')
    @RequiredUserTypes(UserType.INTERNAL)
    getCounselor(@Param('id', ParseIntPipe) id: number) {
        return this.approvedService.getCounselor(id);
    }

    @Patch(':id/review')
    @RequiredUserTypes(UserType.INTERNAL)
    reviewCounselor(
        @Param('id', ParseIntPipe) id: number,
        @Body(
            new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
        )
        body: ReviewCounselorDto,
    ) {
        return this.approvedService.reviewCounselor(
            id,
            body.status,
            body.feedback,
        );
    }
}
