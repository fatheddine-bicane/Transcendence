import { z } from 'zod';
import {
    bookAppointment,
    cancelAppointment,
    joinAppointment,
    listAppointmentMessages,
    listMyAppointments,
    sendAppointmentMessage,
} from '@/lib/api/appointments';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

export const appointmentsRouter = createTRPCRouter({
    mine: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await listMyAppointments(
            ctx.accessToken,
            ctx.locale,
        );
        if (error) {
            mapApiError(error);
        }
        return data.userAppointments;
    }),

    book: authenticatedProcedure
        .input(z.object({ slotId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await bookAppointment(
                ctx.accessToken,
                input.slotId,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data.appointement;
        }),

    cancel: authenticatedProcedure
        .input(z.object({ appointmentId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await cancelAppointment(
                ctx.accessToken,
                input.appointmentId,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data.appointement;
        }),

    join: authenticatedProcedure
        .input(z.object({ appointmentId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await joinAppointment(
                ctx.accessToken,
                input.appointmentId,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    messages: authenticatedProcedure
        .input(
            z.object({
                appointmentId: z.number().int().positive(),
                cursor: z.number().int().positive().nullish(),
                limit: z.number().int().min(1).max(100).optional(),
            }),
        )
        .query(async ({ ctx, input }) => {
            const { data, error } = await listAppointmentMessages(
                ctx.accessToken,
                input.appointmentId,
                { cursor: input.cursor ?? undefined, limit: input.limit },
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    sendMessage: authenticatedProcedure
        .input(
            z.object({
                appointmentId: z.number().int().positive(),
                content: z.string().trim().min(1).max(2000),
            }),
        )
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await sendAppointmentMessage(
                ctx.accessToken,
                input.appointmentId,
                input.content,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),
});
