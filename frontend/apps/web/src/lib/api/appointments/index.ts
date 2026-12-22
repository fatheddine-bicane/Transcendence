import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { logger } from '@/lib/logger.server';
import type {
    BookAppointmentResult,
    CancelAppointmentResult,
    JoinAppointmentResult,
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

async function joinAppointment(
    accessToken: string,
    appointmentId: number,
    lang?: string,
) {
    return apiFetchAuth<JoinAppointmentResult>(
        `${APPOINTMENTS_BASE}/${appointmentId}/join`,
        {
            method: 'POST',
            logger,
            caller: `${component}.join`,
            lang,
            body: {},
        },
        accessToken,
    );
}

export { listMyAppointments, bookAppointment, cancelAppointment, joinAppointment };
export type {
    BookAppointmentResult,
    CancelAppointmentResult,
    JoinAppointmentResult,
    ListMyAppointmentsResult,
    UserAppointmentDto,
} from './types';
