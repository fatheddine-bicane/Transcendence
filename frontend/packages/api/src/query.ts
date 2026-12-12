type QueryValue = string | number | boolean | null | undefined;

function buildQuery(params: Record<string, QueryValue>) {
    const search = new URLSearchParams();

    for (const [key, value] of Object.entries(params)) {
        if (value == null) continue;
        search.set(key, String(value));
    }

    return search.toString();
}

function withQuery(path: string, params: Record<string, QueryValue>) {
    const query = buildQuery(params);
    return query ? `${path}?${query}` : path;
}

export { buildQuery, withQuery };
export type { QueryValue };
