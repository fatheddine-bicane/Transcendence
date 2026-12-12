import type { inferRouterOutputs } from '@trpc/server';
import { z } from 'zod';
import type { AppRouter } from '@/trpc/routers/_app';

type RoleListItem = inferRouterOutputs<AppRouter>['roles']['list']['roles'][number];
type PermissionGroup = inferRouterOutputs<AppRouter>['permissions']['groups']['groups'][number];

const createRoleSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, 'Name is required')
        .max(100, 'Name must be at most 100 characters'),
    description: z
        .string()
        .trim()
        .max(255, 'Description must be at most 255 characters')
        .transform((value) => value || undefined),
    permissionKeys: z.array(z.string().trim().min(1)),
});

const updateRoleSchema = createRoleSchema;

/** Form state keeps description as a string; schema output omits empty as undefined. */
type RoleFormPayload = z.input<typeof createRoleSchema>;

const createRoleDefaultValues: RoleFormPayload = {
    name: '',
    description: '',
    permissionKeys: [],
};

export { createRoleDefaultValues, createRoleSchema, updateRoleSchema };
export type { PermissionGroup, RoleFormPayload, RoleListItem };
