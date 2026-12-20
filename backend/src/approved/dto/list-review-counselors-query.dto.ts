import { IsEnum, IsIn, IsOptional } from 'class-validator';

import { counselors_review_status } from '../../generated/prisma/enums.js';

export const REVIEW_LIST_STATUSES = [
    counselors_review_status.PENDING,
    counselors_review_status.RESUBMIT,
    counselors_review_status.REJECTED,
] as const;

export class ListReviewCounselorsQueryDto {
    @IsOptional()
    @IsEnum(counselors_review_status)
    @IsIn(REVIEW_LIST_STATUSES)
    status?: counselors_review_status;
}
