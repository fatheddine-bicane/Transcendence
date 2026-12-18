import { z } from 'zod';
import { paginationInputSchema } from '@/validation/pagination';
import { LIST_QUERY_DEFAULTS, LIST_QUERY_KEYS } from '@/validation/query';
import { emptyToUndefined } from '@/validation/utils';

const SORT_BY = ['name', 'price', 'expYears'] as const;
const SORT_ORDER = ['asc', 'desc'] as const;

const DEFAULT_SORT_BY = 'name' as const;
const DEFAULT_SORT_ORDER = 'asc' as const;

const listCounselorsInputSchema = paginationInputSchema.extend({
    q: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional().catch(undefined)),
    specialtyId: z.preprocess(
        emptyToUndefined,
        z.coerce.number().int().positive().optional().catch(undefined),
    ),
    languageId: z.preprocess(
        emptyToUndefined,
        z.coerce.number().int().positive().optional().catch(undefined),
    ),
    minPrice: z.preprocess(
        emptyToUndefined,
        z.coerce.number().min(0).optional().catch(undefined),
    ),
    maxPrice: z.preprocess(
        emptyToUndefined,
        z.coerce.number().min(0).optional().catch(undefined),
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

type ListCounselorsInput = z.output<typeof listCounselorsInputSchema>;

const LIST_COUNSELORS_QUERY_KEYS = [
    ...LIST_QUERY_KEYS,
    'specialtyId',
    'languageId',
    'minPrice',
    'maxPrice',
] as const satisfies ReadonlyArray<keyof ListCounselorsInput>;

const LIST_COUNSELORS_QUERY_DEFAULTS = {
    ...LIST_QUERY_DEFAULTS,
    sortBy: DEFAULT_SORT_BY,
    sortOrder: DEFAULT_SORT_ORDER,
} as const;

export {
    DEFAULT_SORT_BY,
    DEFAULT_SORT_ORDER,
    LIST_COUNSELORS_QUERY_DEFAULTS,
    LIST_COUNSELORS_QUERY_KEYS,
    SORT_BY,
    SORT_ORDER,
    listCounselorsInputSchema,
};
export type { ListCounselorsInput };
