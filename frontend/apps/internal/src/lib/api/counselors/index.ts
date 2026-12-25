import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';
import type {
    CounselorReviewTabStatus,
    ReviewDecisionStatus,
} from '@/validation/counselor-review';

const COUNSELORS_REVIEW_BASE = '/counselors/review';
const component = 'internal.counselorReview';

export type CounselorReviewStatus =
    | 'DRAFT'
    | 'PENDING'
    | 'APPROVED'
    | 'REJECTED'
    | 'RESUBMIT';

export type PendingCounselorDto = {
    id: number;
    user_id: number;
    exp_years: number | null;
    price: string | number | null;
    review_status: CounselorReviewStatus;
    review_feedback: string[];
    users: {
        id: number;
        first_name: string;
        last_name: string;
        email: string;
        city: string | null;
        created_at: string;
    };
};

export type CounselorApprovalDocumentType =
    | 'PROFESSIONAL_LICENCE'
    | 'ID_CARD'
    | 'BACKGROUND_CHECK';

export type CounselorApprovalDocumentDto = {
    id: number;
    name: string | null;
    document_type: CounselorApprovalDocumentType;
};

export type CounselorReviewDetailsDto = PendingCounselorDto & {
    professional_title?: string | null;
    license_number?: string | null;
    other_specialties?: string | null;
    specialties?: Array<{
        specialty_id: number;
        specialty?: { name: string };
    }>;
    documents?: CounselorApprovalDocumentDto[];
    users: PendingCounselorDto['users'] & {
        profile?: {
            gender: 'FEMALE' | 'MALE' | 'OTHER' | null;
            languages: Array<{
                language_id: number;
                language?: { name: string };
            }>;
        } | null;
    };
};

export type ReviewCounselorResult = {
    message: string;
    counselorId: number;
    status: CounselorReviewStatus;
    feedback: string;
};

async function listPendingCounselors(
    accessToken: string,
    status: CounselorReviewTabStatus = 'PENDING',
) {
    return apiFetchAuth<PendingCounselorDto[]>(
        withQuery(`${COUNSELORS_REVIEW_BASE}/pending`, { status }),
        { method: 'GET', logger, caller: `${component}.pending` },
        accessToken,
    );
}

async function getCounselorReview(accessToken: string, counselorId: number) {
    return apiFetchAuth<CounselorReviewDetailsDto>(
        `${COUNSELORS_REVIEW_BASE}/${counselorId}`,
        { method: 'GET', logger, caller: `${component}.get` },
        accessToken,
    );
}

async function reviewCounselor(
    accessToken: string,
    counselorId: number,
    body: { status: ReviewDecisionStatus; feedback: string },
) {
    return apiFetchAuth<ReviewCounselorResult>(
        `${COUNSELORS_REVIEW_BASE}/${counselorId}/review`,
        { method: 'PATCH', logger, caller: `${component}.review`, body },
        accessToken,
    );
}

export { listPendingCounselors, getCounselorReview, reviewCounselor };
