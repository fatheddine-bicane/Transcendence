import { z } from 'zod';
import {
    createSlot,
    deleteSlot,
    listCounselorSlots,
    listMySlots,
} from '@/lib/api/slots';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { localizedInput } from '@/trpc/localized-input';
import { mapApiError } from '@/trpc/map-api-error';
import { createCreateSlotSchema, createSlotInputSchema } from '@/validation/create-slot';

export const slotsRouter = createTRPCRouter({
    listByCounselor: authenticatedProcedure
        .input(z.object({ counselorId: z.number().int().positive() }))
        .query(async ({ ctx, input }) => {
            const { data, error } = await listCounselorSlots(
                ctx.accessToken,
                input.counselorId,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }

            return data.counselorSlots;
        }),

    mine: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await listMySlots(ctx.accessToken, ctx.locale);
        if (error) {
            mapApiError(error);
        }
        return data.counselorSlots;
    }),

    create: authenticatedProcedure
        .use(localizedInput(createCreateSlotSchema))
        .input(createSlotInputSchema)
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await createSlot(
                ctx.accessToken,
                input,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data.slot;
        }),

    delete: authenticatedProcedure
        .input(z.object({ slotId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await deleteSlot(
                ctx.accessToken,
                input.slotId,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data.slot;
        }),
});
