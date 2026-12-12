import { z } from 'zod';
import {
    deleteUser,
    getUser,
    inviteUser,
    listUsers,
    resendInvite,
    updateUser,
} from '@/lib/api/users';
import { paginationInputSchema } from '@/validation/pagination';
import { inviteUserSchema, updateUserSchema } from '@/validation/user';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

export const usersRouter = createTRPCRouter({
    list: authenticatedProcedure.input(paginationInputSchema).query(async ({ ctx, input }) => {
        const { data, error } = await listUsers(ctx.accessToken, input);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    get: authenticatedProcedure
        .input(z.object({ id: z.number().int().positive() }))
        .query(async ({ ctx, input }) => {
            const { data, error } = await getUser(ctx.accessToken, input.id);
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    invite: authenticatedProcedure.input(inviteUserSchema).mutation(async ({ ctx, input }) => {
        const { data, error } = await inviteUser(ctx.accessToken, input);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    resendInvite: authenticatedProcedure
        .input(z.object({ id: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await resendInvite(ctx.accessToken, input.id);
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    update: authenticatedProcedure
        .input(z.object({ id: z.number().int().positive() }).and(updateUserSchema))
        .mutation(async ({ ctx, input }) => {
            const { id, ...body } = input;
            const { data, error } = await updateUser(ctx.accessToken, id, body);
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    delete: authenticatedProcedure
        .input(z.object({ id: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { error } = await deleteUser(ctx.accessToken, input.id);
            if (error) {
                mapApiError(error);
            }
            return { ok: true as const };
        }),
});
