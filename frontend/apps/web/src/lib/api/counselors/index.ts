import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';
import type { ListCounselorsInput } from '@/validation/list-counselors';

const COUNSELORS_BASE = '/counselors';

export type CounselorGender = 'FEMALE' | 'MALE' | 'OTHER';

export type CounselorDto = {
    counselorId: number;
    firstName: string;
    lastName: string;
    bio: string | null;
    gender: CounselorGender | null;
    expYears: number | null;
    price: number | null;
    specialties: string[];
    languages: string[];
};

export type ListCounselorsResult = {
    counselors: CounselorDto[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
};

const component = 'web.counselors';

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

export { listCounselors };
