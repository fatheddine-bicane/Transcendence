import { listLanguages, listSpecialties } from '@/lib/api/catalog';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

export const catalogRouter = createTRPCRouter({
    specialties: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await listSpecialties(ctx.accessToken, ctx.locale);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    languages: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await listLanguages(ctx.accessToken, ctx.locale);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),
});
