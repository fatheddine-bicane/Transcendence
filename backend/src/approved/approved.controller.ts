import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Query,
    Req,
} from '@nestjs/common';

import { ApprovedService } from './approved.service.js';
import { ListReviewCounselorsQueryDto } from './dto/list-review-counselors-query.dto.js';
import { ReviewCounselorDto } from './dto/review-counselor.dto.js';
import {
    ApplicationChangesDto,
    SubmitCounselorDto,
} from './dto/submit-counselor.dto.js';
import { Permission } from '../auth/constants/permissions.js';
import {
    RequiredPermissions,
    RequiredUserTypes,
} from '../auth/decorators/auth.decorator.js';
import type { RequestUserObject } from '../auth/dto/auth.dto.js';
import { UserType } from '../auth/enums/user-type.enum.js';
import {
    StrictValidationPipe,
    TransformValidationPipe,
} from '../common/pipes/strict-validation.pipe.js';

@Controller('counselors/review')
export class ApprovedController {
    constructor(private readonly approvedService: ApprovedService) {}

    @Get('pending')
    @RequiredUserTypes(UserType.INTERNAL)
    @RequiredPermissions(Permission.COUNSELORS_REVIEW)
    getPendingCounselors(
        @Query(StrictValidationPipe) query: ListReviewCounselorsQueryDto,
    ) {
        return this.approvedService.getPendingCounselors(query.status);
    }

    @Get('me')
    @RequiredUserTypes(UserType.COUNSELOR)
    @RequiredPermissions(Permission.COUNSELORS_SUBMIT)
    getMyReview(@Req() req: RequestUserObject) {
        return this.approvedService.getMyReview(req.user.id);
    }

    @Patch('submit')
    @RequiredUserTypes(UserType.COUNSELOR)
    @RequiredPermissions(Permission.COUNSELORS_SUBMIT)
    submitCounselor(
        @Req() req: RequestUserObject,
        @Body(TransformValidationPipe) body: SubmitCounselorDto,
    ) {
        return this.approvedService.submitCounselor(req.user.id, body);
    }

    @Patch('resubmit')
    @RequiredUserTypes(UserType.COUNSELOR)
    @RequiredPermissions(Permission.COUNSELORS_SUBMIT)
    resubmitCounselor(
        @Req() req: RequestUserObject,
        @Body(TransformValidationPipe) body: ApplicationChangesDto,
    ) {
        return this.approvedService.resubmitCounselor(req.user.id, body);
    }

    @Get(':id')
    @RequiredUserTypes(UserType.INTERNAL)
    @RequiredPermissions(Permission.COUNSELORS_REVIEW)
    getCounselor(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: RequestUserObject,
    ) {
        const canReview = req.user.permissions.includes(
            Permission.COUNSELORS_REVIEW,
        );
        return this.approvedService.getCounselor(id, canReview);
    }

    @Patch(':id/review')
    @RequiredUserTypes(UserType.INTERNAL)
    @RequiredPermissions(Permission.COUNSELORS_REVIEW)
    reviewCounselor(
        @Param('id', ParseIntPipe) id: number,
        @Body(StrictValidationPipe) body: ReviewCounselorDto,
    ) {
        return this.approvedService.reviewCounselor(
            id,
            body.status,
            body.feedback,
        );
    }
}
