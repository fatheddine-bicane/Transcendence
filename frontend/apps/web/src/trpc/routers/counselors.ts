import { z } from 'zod';
import {
    getMyCounselorReview,
    listCounselors,
    resolveCounselorDetails,
} from '@/lib/api/counselors';
import { listCounselorsInputSchema } from '@/validation/list-counselors';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

export const counselorsRouter = createTRPCRouter({
    list: authenticatedProcedure
        .input(listCounselorsInputSchema)
        .query(async ({ ctx, input }) => {
            const { data, error } = await listCounselors(
                ctx.accessToken,
                input,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    get: authenticatedProcedure
        .input(z.object({ id: z.number().int().positive() }))
        .query(async ({ ctx, input }) => {
            try {
                return await resolveCounselorDetails(
                    ctx.accessToken,
                    input.id,
                    ctx.locale,
                );
            } catch (error) {
                mapApiError(error);
            }
        }),

    myReview: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await getMyCounselorReview(
            ctx.accessToken,
            ctx.locale,
        );
        if (error) {
            mapApiError(error);
        }
        return data;
    }),
});
