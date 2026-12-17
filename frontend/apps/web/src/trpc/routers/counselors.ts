import { listCounselors } from '@/lib/api/counselors';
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
});
