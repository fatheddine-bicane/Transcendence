import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { logger } from '@/lib/logger.server';
import type {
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

export { listMyAppointments, cancelAppointment };
export type {
    CancelAppointmentResult,
    ListMyAppointmentsResult,
    UserAppointmentDto,
} from './types';
