import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';
import type {
    BookAppointmentResult,
    CancelAppointmentResult,
    ChatMessageDto,
    JoinAppointmentResult,
    ListAppointmentMessagesResult,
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

async function listAppointmentMessages(
    accessToken: string,
    appointmentId: number,
    params: { cursor?: number; limit?: number } = {},
    lang?: string,
) {
    return apiFetchAuth<ListAppointmentMessagesResult>(
        withQuery(`${APPOINTMENTS_BASE}/${appointmentId}/messages`, params),
        { method: 'GET', logger, caller: `${component}.listMessages`, lang },
        accessToken,
    );
}

async function sendAppointmentMessage(
    accessToken: string,
    appointmentId: number,
    content: string,
    lang?: string,
) {
    return apiFetchAuth<ChatMessageDto>(
        `${APPOINTMENTS_BASE}/${appointmentId}/messages`,
        {
            method: 'POST',
            logger,
            caller: `${component}.sendMessage`,
            lang,
            body: { content },
        },
        accessToken,
    );
}

export {
    listMyAppointments,
    bookAppointment,
    cancelAppointment,
    joinAppointment,
    listAppointmentMessages,
    sendAppointmentMessage,
};
export type {
    BookAppointmentResult,
    CancelAppointmentResult,
    ChatMessageDto,
    ChatMessageSenderDto,
    JoinAppointmentResult,
    ListAppointmentMessagesResult,
    ListMyAppointmentsResult,
    UserAppointmentDto,
} from './types';
