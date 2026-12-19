import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';
import type { ListCounselorSlotsResult } from './types';

const SLOTS_BASE = '/slots';
const component = 'web.slots';

async function listCounselorSlots(
    accessToken: string,
    counselorId: number,
    lang?: string,
) {
    return apiFetchAuth<ListCounselorSlotsResult>(
        withQuery(SLOTS_BASE, { counselorId }),
        { method: 'GET', logger, caller: `${component}.listByCounselor`, lang },
        accessToken,
    );
}

export { listCounselorSlots };
export type { CounselorSlotDto, ListCounselorSlotsResult } from './types';
