import type { inferRouterOutputs } from '@trpc/server';
import { z } from 'zod';
import type { AppRouter } from '@/trpc/routers/_app';

type UserListItem = inferRouterOutputs<AppRouter>['users']['list']['users'][number];
type UserDetail = inferRouterOutputs<AppRouter>['users']['get']['user'];

const inviteUserSchema = z.object({
    email: z.string().trim().min(1, 'Email is required').pipe(z.email('Enter a valid email')),
    firstName: z
        .string()
        .trim()
        .min(1, 'First name is required')
        .max(150, 'First name must be at most 150 characters'),
    lastName: z
        .string()
        .trim()
        .min(1, 'Last name is required')
        .max(150, 'Last name must be at most 150 characters'),
    roleId: z.number().int().positive('Select a role'),
});

const updateUserSchema = z.object({
    firstName: z
        .string()
        .trim()
        .min(1, 'First name is required')
        .max(150, 'First name must be at most 150 characters'),
    lastName: z
        .string()
        .trim()
        .min(1, 'Last name is required')
        .max(150, 'Last name must be at most 150 characters'),
    email: z.string().trim().min(1, 'Email is required').pipe(z.email('Enter a valid email')),
    roleId: z.number().int().positive().optional(),
});

type InviteUserPayload = z.input<typeof inviteUserSchema>;
type UpdateUserPayload = z.input<typeof updateUserSchema>;

const inviteUserDefaultValues: InviteUserPayload = {
    email: '',
    firstName: '',
    lastName: '',
    roleId: 0,
};

const INVITE_BLOCKED_ROLE_NAMES = new Set(['counselor', 'patient']);

function isInviteAssignableRole(name: string) {
    return !INVITE_BLOCKED_ROLE_NAMES.has(name);
}

export {
    inviteUserDefaultValues,
    inviteUserSchema,
    isInviteAssignableRole,
    updateUserSchema,
};
export type { InviteUserPayload, UpdateUserPayload, UserDetail, UserListItem };
