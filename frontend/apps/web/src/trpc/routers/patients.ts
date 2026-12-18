import { getPreferences, upsertPreferences } from '@/lib/api/patients';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';
import { upsertPatientPreferencesSchema } from '@/validation/patient-preferences';

export const patientsRouter = createTRPCRouter({
    preferences: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await getPreferences(ctx.accessToken, ctx.locale);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    upsertPreferences: authenticatedProcedure
        .input(upsertPatientPreferencesSchema)
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await upsertPreferences(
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
