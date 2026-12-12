import { z } from 'zod';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 3;
const MAX_PAGE_SIZE = 50;

function asSingle(value: unknown) {
    return Array.isArray(value) ? value[0] : value;
}

const paginationInputSchema = z
    .object({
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
    })
    .optional()
    .default({
        page: DEFAULT_PAGE,
        pageSize: DEFAULT_PAGE_SIZE,
    });

type PaginationInput = z.output<typeof paginationInputSchema>;

export { DEFAULT_PAGE, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, paginationInputSchema };
export type { PaginationInput };
