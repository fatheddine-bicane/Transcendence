import { listPermissionGroups, listPermissions } from '@/lib/api/permissions';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

export const permissionsRouter = createTRPCRouter({
    list: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await listPermissions(ctx.accessToken);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    groups: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await listPermissionGroups(ctx.accessToken);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),
});
