import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';
import type { ListCounselorsInput } from '@/validation/list-counselors';
import type {
    ApplicationChangesInput,
    SubmitCounselorReviewInput,
} from '@/validation/counselor-onboarding';
import type {
    CounselorDetailsDto,
    CounselorReviewMutationResult,
    CounselorReviewResult,
    GetCounselorResult,
    ListCounselorsResult,
} from './types';

const COUNSELORS_BASE = '/counselors';
const component = 'web.counselors';

function aboutParagraphsFromBio(bio: string | null): string[] {
    if (!bio) {
        return [];
    }
    return bio
        .split(/\n{2,}/)
        .map((part) => part.trim())
        .filter(Boolean);
}

function toCounselorDetails(payload: GetCounselorResult): CounselorDetailsDto {
    const { counselor } = payload;
    return {
        ...counselor,
        avatarUrl: null,
        aboutParagraphs: aboutParagraphsFromBio(counselor.bio),
    };
}

async function listCounselors(
    accessToken: string,
    params: Partial<ListCounselorsInput> = {},
    lang?: string,
) {
    return apiFetchAuth<ListCounselorsResult>(
        withQuery(COUNSELORS_BASE, params),
        { method: 'GET', logger, caller: `${component}.list`, lang },
        accessToken,
    );
}

async function getCounselor(accessToken: string, counselorId: number, lang?: string) {
    return apiFetchAuth<GetCounselorResult>(
        `${COUNSELORS_BASE}/${counselorId}`,
        { method: 'GET', logger, caller: `${component}.get`, lang },
        accessToken,
    );
}

async function resolveCounselorDetails(
    accessToken: string,
    counselorId: number,
    lang?: string,
): Promise<CounselorDetailsDto> {
    const { data, error } = await getCounselor(accessToken, counselorId, lang);
    if (error) {
        throw error;
    }
    return toCounselorDetails(data);
}

async function getMyCounselorReview(accessToken: string, lang?: string) {
    return apiFetchAuth<CounselorReviewResult>(
        `${COUNSELORS_BASE}/review/me`,
        { method: 'GET', logger, caller: `${component}.reviewMe`, lang },
        accessToken,
    );
}

async function submitCounselorReview(
    accessToken: string,
    body: SubmitCounselorReviewInput,
    lang?: string,
) {
    return apiFetchAuth<CounselorReviewMutationResult>(
        `${COUNSELORS_BASE}/review/submit`,
        { method: 'PATCH', body, logger, caller: `${component}.submitReview`, lang },
        accessToken,
    );
}

async function resubmitCounselorReview(
    accessToken: string,
    body: ApplicationChangesInput,
    lang?: string,
) {
    return apiFetchAuth<CounselorReviewMutationResult>(
        `${COUNSELORS_BASE}/review/resubmit`,
        { method: 'PATCH', body, logger, caller: `${component}.resubmitReview`, lang },
        accessToken,
    );
}

export {
    listCounselors,
    getCounselor,
    resolveCounselorDetails,
    getMyCounselorReview,
    submitCounselorReview,
    resubmitCounselorReview,
};
export type {
    CounselorApprovalDocumentType,
    CounselorGender,
    CounselorDto,
    CounselorDetailsDto,
    CounselorReviewMutationResult,
    CounselorReviewProfileDto,
    CounselorReviewResult,
    CounselorReviewStatus,
    ListCounselorsResult,
    GetCounselorResult,
} from './types';
