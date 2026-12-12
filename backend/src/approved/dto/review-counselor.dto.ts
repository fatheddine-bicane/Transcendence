import { IsEnum, IsIn, IsNotEmpty, IsString } from 'class-validator';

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
    @IsNotEmpty()
    feedback: string;
}
