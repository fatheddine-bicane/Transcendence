import { z } from 'zod';
import { paginationInputSchema } from '@/validation/pagination';
import { emptyToUndefined } from '@/validation/utils';

const USER_TYPES = ['internal', 'counselor', 'patient'] as const;
const SORT_BY = ['name', 'email', 'updatedAt', 'createdAt'] as const;
const SORT_ORDER = ['asc', 'desc'] as const;

const DEFAULT_SORT_BY = 'name' as const;
const DEFAULT_SORT_ORDER = 'asc' as const;

const listUsersInputSchema = paginationInputSchema.extend({
    q: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional().catch(undefined)),
    userType: z.preprocess(emptyToUndefined, z.enum(USER_TYPES).optional().catch(undefined)),
    roleId: z.preprocess(
        emptyToUndefined,
        z.coerce.number().int().positive().optional().catch(undefined),
    ),
    sortBy: z.preprocess(
        emptyToUndefined,
        z.enum(SORT_BY).default(DEFAULT_SORT_BY).catch(DEFAULT_SORT_BY),
    ),
    sortOrder: z.preprocess(
        emptyToUndefined,
        z.enum(SORT_ORDER).default(DEFAULT_SORT_ORDER).catch(DEFAULT_SORT_ORDER),
    ),
});

type ListUsersInput = z.output<typeof listUsersInputSchema>;

export {
    DEFAULT_SORT_BY,
    DEFAULT_SORT_ORDER,
    SORT_BY,
    SORT_ORDER,
    USER_TYPES,
    listUsersInputSchema,
};
export type { ListUsersInput };
