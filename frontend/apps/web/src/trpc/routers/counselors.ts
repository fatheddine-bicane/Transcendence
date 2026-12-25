import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { isCounselorAccessToken } from '@/lib/api/auth';
import {
    getMyCounselorReview,
    listCounselors,
    resolveCounselorDetails,
    resubmitCounselorReview,
    submitCounselorReview,
} from '@/lib/api/counselors';
import {
    applicationChangesSchema,
    submitCounselorReviewSchema,
} from '@/validation/counselor-onboarding';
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
        if (!isCounselorAccessToken(ctx.accessToken)) {
            throw new TRPCError({ code: 'FORBIDDEN' });
        }
        const { data, error } = await getMyCounselorReview(
            ctx.accessToken,
            ctx.locale,
        );
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    submitReview: authenticatedProcedure
        .input(submitCounselorReviewSchema)
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await submitCounselorReview(
                ctx.accessToken,
                input,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    resubmitReview: authenticatedProcedure
        .input(applicationChangesSchema)
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await resubmitCounselorReview(
                ctx.accessToken,
                input,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),
});
