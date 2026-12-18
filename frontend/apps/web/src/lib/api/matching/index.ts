import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import type { CounselorDto } from '@/lib/api/counselors';
import { logger } from '@/lib/logger.server';

const MATCHING_BASE = '/matching';

export type SuggestedCounselorDto = CounselorDto & {
    matchScore: number;
    matchPercent: number;
    matchReasons: string[];
};

export type MatchedForDto = {
    concern: string;
    languages: string[];
};

export type ListSuggestedCounselorsResult = {
    counselors: SuggestedCounselorDto[];
    total: number;
    matchedFor: MatchedForDto | null;
};

export type ListSuggestedCounselorsParams = {
    limit?: number;
    strictConcern?: boolean;
};

const component = 'web.matching';

async function listSuggestedCounselors(
    accessToken: string,
    params: ListSuggestedCounselorsParams = {},
    lang?: string,
) {
    return apiFetchAuth<ListSuggestedCounselorsResult>(
        withQuery(`${MATCHING_BASE}/suggestions`, params),
        { method: 'GET', logger, caller: `${component}.suggestions`, lang },
        accessToken,
    );
}

export { listSuggestedCounselors };
