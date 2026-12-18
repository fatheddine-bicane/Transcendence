export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 50;

export type ResolvePaginationInput = {
    page?: number;
    pageSize?: number;
    total: number;
    defaultPageSize?: number;
    maxPageSize?: number;
};

export type ResolvedPagination = {
    page: number;
    pageSize: number;
    totalPages: number;
    skip: number;
    take: number;
};

function resolvePagination({
    page: requestedPage = 1,
    pageSize: requestedPageSize,
    total,
    defaultPageSize = DEFAULT_PAGE_SIZE,
    maxPageSize = MAX_PAGE_SIZE,
}: ResolvePaginationInput): ResolvedPagination {
    const pageSize = Math.min(
        requestedPageSize ?? defaultPageSize,
        maxPageSize,
    );
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const skip = (page - 1) * pageSize;

    return {
        page,
        pageSize,
        totalPages,
        skip,
        take: pageSize,
    };
}

export { resolvePagination };
