import { z } from 'zod';
import {
    getCounselorReview,
    listPendingCounselors,
    reviewCounselor,
} from '@/lib/api/counselors';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';
import {
    counselorReviewListInputSchema,
    reviewCounselorInputSchema,
} from '@/validation/counselor-review';

export const counselorsRouter = createTRPCRouter({
    pending: authenticatedProcedure
        .input(counselorReviewListInputSchema.optional())
        .query(async ({ ctx, input }) => {
            const { data, error } = await listPendingCounselors(
                ctx.accessToken,
                input?.status ?? 'PENDING',
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    get: authenticatedProcedure
        .input(z.object({ id: z.number().int().positive() }))
        .query(async ({ ctx, input }) => {
            const { data, error } = await getCounselorReview(ctx.accessToken, input.id);
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    review: authenticatedProcedure
        .input(reviewCounselorInputSchema)
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await reviewCounselor(ctx.accessToken, input.counselorId, {
                status: input.status,
                feedback: input.feedback,
            });
            if (error) {
                mapApiError(error);
            }
            return data;
        }),
});
