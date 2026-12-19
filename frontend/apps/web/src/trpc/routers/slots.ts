import { z } from 'zod';
import { listCounselorSlots } from '@/lib/api/slots';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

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
});
