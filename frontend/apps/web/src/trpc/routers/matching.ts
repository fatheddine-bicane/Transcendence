import { z } from 'zod';
import { listSuggestedCounselors } from '@/lib/api/matching';
import { SUGGESTIONS_LIMIT } from '@/lib/matching';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

const listSuggestedInputSchema = z.object({
    limit: z.number().int().min(1).max(20).default(SUGGESTIONS_LIMIT),
    strictConcern: z.boolean().optional(),
});

export const matchingRouter = createTRPCRouter({
    suggestions: authenticatedProcedure
        .input(listSuggestedInputSchema)
        .query(async ({ ctx, input }) => {
            const { data, error } = await listSuggestedCounselors(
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
