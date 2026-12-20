import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { logger } from '@/lib/logger.server';
import type {
    BookAppointmentResult,
    CancelAppointmentResult,
    ListMyAppointmentsResult,
} from './types';

const APPOINTMENTS_BASE = '/appointments';
const component = 'web.appointments';

async function listMyAppointments(accessToken: string, lang?: string) {
    return apiFetchAuth<ListMyAppointmentsResult>(
        `${APPOINTMENTS_BASE}/me`,
        { method: 'GET', logger, caller: `${component}.listMine`, lang },
        accessToken,
    );
}

async function bookAppointment(
    accessToken: string,
    slotId: number,
    lang?: string,
) {
    return apiFetchAuth<BookAppointmentResult>(
        APPOINTMENTS_BASE,
        {
            method: 'POST',
            logger,
            caller: `${component}.book`,
            lang,
            body: { slotId },
        },
        accessToken,
    );
}

async function cancelAppointment(
    accessToken: string,
    appointmentId: number,
    lang?: string,
) {
    return apiFetchAuth<CancelAppointmentResult>(
        `${APPOINTMENTS_BASE}/${appointmentId}`,
        {
            method: 'DELETE',
            logger,
            caller: `${component}.cancel`,
            lang,
            body: {},
        },
        accessToken,
    );
}

export { listMyAppointments, bookAppointment, cancelAppointment };
export type {
    BookAppointmentResult,
    CancelAppointmentResult,
    ListMyAppointmentsResult,
    UserAppointmentDto,
} from './types';
