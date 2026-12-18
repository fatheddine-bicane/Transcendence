import { z } from 'zod';
import {
    createRole,
    deleteRole,
    getRole,
    listRoles,
    updateRole,
    type RoleDto,
} from '@/lib/api/roles';
import { MAX_PAGE_SIZE, paginationInputSchema } from '@/validation/pagination';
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

    // Temp: page through roles.list until infinite-scroll options exist for invite/edit dropdowns.
    listAll: authenticatedProcedure.query(async ({ ctx }) => {
        const roles: RoleDto[] = [];
        let page = 1;
        let totalPages = 1;

        do {
            const { data, error } = await listRoles(ctx.accessToken, {
                page,
                pageSize: MAX_PAGE_SIZE,
            });
            if (error) {
                mapApiError(error);
            }
            roles.push(...data.roles);
            totalPages = data.totalPages;
            page += 1;
        } while (page <= totalPages);

        return { roles };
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
        .input(z.object({ id: z.number().int().positive() }).and(updateRoleSchema))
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
