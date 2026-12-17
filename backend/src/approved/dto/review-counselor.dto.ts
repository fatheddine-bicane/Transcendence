import { IsEnum, IsIn, IsString, Matches } from 'class-validator';

import { counselors_review_status } from '../../generated/prisma/enums.js';

export class ReviewCounselorDto {
    @IsEnum(counselors_review_status)
    @IsIn([
        counselors_review_status.APPROVED,
        counselors_review_status.REJECTED,
        counselors_review_status.RESUBMIT,
    ])
    status: counselors_review_status;

    @IsString()
    @Matches(/\S/, { message: 'feedback should not be empty' })
    feedback: string;
}
