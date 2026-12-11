import { z } from 'zod';
import {
    createRole,
    deleteRole,
    getRole,
    listRoles,
    updateRole,
} from '@/lib/api/roles';
import { paginationInputSchema } from '@/validation/pagination';
import { createRoleSchema, updateRoleSchema } from '@/validation/role';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

export const rolesRouter = createTRPCRouter({
    list: authenticatedProcedure.input(paginationInputSchema).query(async ({ ctx, input }) => {
        const { data, error } = await listRoles(ctx.accessToken, input);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    get: authenticatedProcedure
        .input(z.object({ id: z.number().int().positive() }))
        .query(async ({ ctx, input }) => {
            const { data, error } = await getRole(ctx.accessToken, input.id);
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    create: authenticatedProcedure.input(createRoleSchema).mutation(async ({ ctx, input }) => {
        const { data, error } = await createRole(ctx.accessToken, input);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    update: authenticatedProcedure
        .input(
            z
                .object({ id: z.number().int().positive() })
                .and(updateRoleSchema),
        )
        .mutation(async ({ ctx, input }) => {
            const { id, ...body } = input;
            const { data, error } = await updateRole(ctx.accessToken, id, body);
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    delete: authenticatedProcedure
        .input(z.object({ id: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { error } = await deleteRole(ctx.accessToken, input.id);
            if (error) {
                mapApiError(error);
            }
            return { ok: true as const };
        }),
});
