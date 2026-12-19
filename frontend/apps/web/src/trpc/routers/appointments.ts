import { z } from 'zod';
import {
    bookAppointment,
    cancelAppointment,
    listMyAppointments,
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
});
