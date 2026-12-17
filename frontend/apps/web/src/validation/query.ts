import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/validation/pagination';

type QueryParamValue = string | number;

const LIST_QUERY_KEYS = ['page', 'pageSize', 'q', 'sortBy', 'sortOrder'] as const;

const LIST_QUERY_DEFAULTS = {
    page: DEFAULT_PAGE,
    pageSize: DEFAULT_PAGE_SIZE,
} as const;

function appendQueryParams<TKey extends string>(
    search: URLSearchParams,
    params: Partial<Record<TKey, QueryParamValue | null | undefined>>,
    keys: readonly TKey[],
    defaults: Partial<Record<TKey, QueryParamValue>> = {},
) {
    for (const key of keys) {
        const value = params[key];
        if (value == null || value === '') continue;
        if (Object.hasOwn(defaults, key) && value === defaults[key]) continue;
        search.set(key, String(value));
    }
}

export { appendQueryParams, LIST_QUERY_DEFAULTS, LIST_QUERY_KEYS };
export type { QueryParamValue };
