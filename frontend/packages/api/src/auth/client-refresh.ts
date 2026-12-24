let inFlightRefresh: Promise<string> | null = null;

type RefreshOptions = {
    refreshPath: string;
    persistToken: (accessToken: string) => Promise<void>;
};

/**
 * Deduplicates concurrent refresh calls in the browser so refresh-token
 * rotation does not race and revoke the active session.
 */
async function refreshSessionSingleFlight({
    refreshPath,
    persistToken,
}: RefreshOptions): Promise<string> {
    if (inFlightRefresh) {
        return inFlightRefresh;
    }

    inFlightRefresh = (async () => {
        const response = await fetch(refreshPath, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
        });

        if (!response.ok) {
            throw new Error(`Refresh failed with status ${response.status}`);
        }

        const data = (await response.json()) as { accessToken?: string };
        if (!data.accessToken) {
            throw new Error('Refresh response missing accessToken');
        }

        await persistToken(data.accessToken);
        return data.accessToken;
    })().finally(() => {
        inFlightRefresh = null;
    });

    return inFlightRefresh;
}

type RefreshingFetchOptions = {
    refreshPath: string;
    trpcEndpoint: string;
    extraHeaders?: Record<string, string>;
};

function getRequestUrl(input: RequestInfo | URL): string {
    if (typeof input === 'string') return input;
    if (input instanceof URL) return input.toString();
    return input.url;
}

async function hasUnauthorizedBatchError(response: Response): Promise<boolean> {
    if (response.status === 401) return true;
    if (response.status !== 207) return false;

    try {
        const text = await response.clone().text();
        return text.includes('"code":"UNAUTHORIZED"');
    } catch {
        return false;
    }
}

/**
 * Wraps `fetch` for tRPC's `httpBatchLink` so client-side `UNAUTHORIZED` (401)
 * responses trigger a single-flight token refresh and retry once.
 * `FORBIDDEN` (403) responses are returned untouched.
 */
function createRefreshingTrpcFetch({
    refreshPath,
    trpcEndpoint,
    extraHeaders,
}: RefreshingFetchOptions): typeof fetch {
    const persistToken = async (token: string) => {
        const res = await fetch(`${trpcEndpoint}/auth.setAccessToken`, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json',
                ...extraHeaders,
            },
            body: JSON.stringify({ token }),
        });
        if (!res.ok) {
            throw new Error(`Failed to persist refreshed access token (${res.status})`);
        }
    };

    return async (input, init) => {
        const response = await fetch(input, init);
        const url = getRequestUrl(input);

        if (
            url.includes('auth.setAccessToken') ||
            url.includes('auth.signOut') ||
            !(await hasUnauthorizedBatchError(response))
        ) {
            return response;
        }

        try {
            await refreshSessionSingleFlight({ refreshPath, persistToken });
            return await fetch(input, init);
        } catch {
            return response;
        }
    };
}

export { refreshSessionSingleFlight, createRefreshingTrpcFetch };
