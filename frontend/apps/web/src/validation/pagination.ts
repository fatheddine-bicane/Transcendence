import { z } from 'zod';
import { asSingle } from '@/validation/utils';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;
const PAGE_SIZES = [10, 20, 50] as const;

const paginationInputSchema = z.object({
    page: z.preprocess(
        asSingle,
        z.coerce.number().int().positive().default(DEFAULT_PAGE).catch(DEFAULT_PAGE),
    ),
    pageSize: z.preprocess(
        asSingle,
        z.coerce
            .number()
            .int()
            .positive()
            .max(MAX_PAGE_SIZE)
            .default(DEFAULT_PAGE_SIZE)
            .catch(DEFAULT_PAGE_SIZE),
    ),
});

type PaginationInput = z.output<typeof paginationInputSchema>;

export { DEFAULT_PAGE, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, PAGE_SIZES, paginationInputSchema };
export type { PaginationInput };
