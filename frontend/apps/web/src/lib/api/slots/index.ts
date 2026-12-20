import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';
import type { CounselorSlotDto, ListCounselorSlotsResult } from './types';

const SLOTS_BASE = '/slots';
const component = 'web.slots';

export type CreateSlotInput = {
    startTime: string;
    endTime: string;
};

export type CreateSlotResult = {
    slot: CounselorSlotDto;
};

export type DeleteSlotResult = {
    slot: { slotId: number };
};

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

async function listMySlots(accessToken: string, lang?: string) {
    return apiFetchAuth<ListCounselorSlotsResult>(
        `${SLOTS_BASE}/me`,
        { method: 'GET', logger, caller: `${component}.listMine`, lang },
        accessToken,
    );
}

async function createSlot(accessToken: string, input: CreateSlotInput, lang?: string) {
    return apiFetchAuth<CreateSlotResult>(
        SLOTS_BASE,
        {
            method: 'POST',
            logger,
            caller: `${component}.create`,
            lang,
            body: input,
        },
        accessToken,
    );
}

async function deleteSlot(accessToken: string, slotId: number, lang?: string) {
    return apiFetchAuth<DeleteSlotResult>(
        `${SLOTS_BASE}/${slotId}`,
        {
            method: 'DELETE',
            logger,
            caller: `${component}.delete`,
            lang,
            body: {},
        },
        accessToken,
    );
}

export { listCounselorSlots, listMySlots, createSlot, deleteSlot };
export type { CounselorSlotDto, ListCounselorSlotsResult } from './types';
