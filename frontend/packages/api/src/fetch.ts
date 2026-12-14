import 'server-only';

import { createLogger, type Logger } from '@repo/logger/server';
import { getValidAccessToken } from './auth/session';
import { env } from './env';

const defaultLogger = createLogger('api');

type ApiResult<T> =
    | { data: T; error: null; meta: { headers: Headers } }
    | { data: null; error: Error; meta: { headers: Headers | null } };

type ApiFetchInit = Omit<RequestInit, 'body' | 'headers'> & {
    headers?: HeadersInit;
    body?: BodyInit | Record<string, unknown> | null;
    /** App logger (e.g. internal/web). Not sent to Nest. */
    logger?: Logger;
    /** Label for structured logs (e.g. `roles.list`). Not sent to Nest. */
    caller?: string;
    /** UI locale forwarded to Nest as `Cookie: lang=` for localized errors. */
    lang?: string;
};

class ApiUnauthorizedError extends Error {
    constructor() {
        super('Unauthorized');
        this.name = 'ApiUnauthorizedError';
    }
}

type ApiProblem = {
    title: string | null;
    detail: string | null;
    errors: string[];
};

function resolveApiProblemMessage(status: number, problem: Partial<ApiProblem>): string {
    return (
        problem.detail ??
        problem.errors?.[0] ??
        problem.title ??
        `API request failed with status ${status}`
    );
}

class ApiRequestError extends Error {
    status: number;
    /** Nest `application/problem+json` `title`, when present. */
    title: string | null;
    /** Nest `application/problem+json` `detail`, when present. */
    detail: string | null;
    /** Nest validation / multi-error list from problem+json `errors`. */
    errors: string[];

    constructor(status: number, problem: Partial<ApiProblem> = {}) {
        super(resolveApiProblemMessage(status, problem));
        this.name = 'ApiRequestError';
        this.status = status;
        this.title = problem.title ?? null;
        this.detail = problem.detail ?? null;
        this.errors = problem.errors ?? [];
    }
}

function asNonEmptyString(value: unknown): string | null {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

async function readApiProblem(
    response: Response,
    log: Logger,
    caller?: string,
): Promise<ApiProblem> {
    const result: ApiProblem = { title: null, detail: null, errors: [] };

    try {
        const text = await response.text();
        if (!text) {
            return result;
        }

        const body: unknown = JSON.parse(text);
        if (!body || typeof body !== 'object') {
            return result;
        }

        const problem = body as {
            detail?: unknown;
            errors?: unknown;
            title?: unknown;
        };

        result.title = asNonEmptyString(problem.title);
        result.detail = asNonEmptyString(problem.detail);
        if (Array.isArray(problem.errors)) {
            result.errors = problem.errors
                .map(asNonEmptyString)
                .filter((item): item is string => item != null);
        }

        return result;
    } catch (error) {
        log.warn({ err: error, caller }, 'Failed to read API problem detail');
        return result;
    }
}

function getErrorMessage(error: unknown) {
    if (!error) return;
    if (typeof error === 'string') return error;
    if (typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
        return error.message;
    }

    return String(error);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return (
        typeof value === 'object' &&
        value !== null &&
        !(value instanceof Blob) &&
        !(value instanceof ArrayBuffer) &&
        !(value instanceof FormData) &&
        !(value instanceof URLSearchParams) &&
        !(value instanceof ReadableStream) &&
        !ArrayBuffer.isView(value)
    );
}

async function apiFetch<T>(path: string, init: ApiFetchInit = {}): Promise<ApiResult<T>> {
    const {
        body,
        headers: initHeaders,
        caller,
        logger: initLogger,
        lang,
        ...rest
    } = init;
    const log = initLogger ?? defaultLogger;

    try {
        const url = `${env.API_URL}${path.startsWith('/') ? path : `/${path}`}`;

        const headers = new Headers({ 'Content-Type': 'application/json' });
        new Headers(initHeaders).forEach((value, key) => {
            headers.set(key, value);
        });
        if (lang) {
            const existing = headers.get('Cookie');
            headers.set(
                'Cookie',
                existing ? `${existing}; lang=${lang}` : `lang=${lang}`,
            );
        }

        const response = await fetch(url, {
            ...rest,
            method: rest.method ?? (body != null ? 'POST' : 'GET'),
            headers,
            body: isPlainObject(body) ? JSON.stringify(body) : body,
        });

        if (response.status === 401) {
            return {
                data: null,
                error: new ApiUnauthorizedError(),
                meta: { headers: response.headers },
            };
        }

        if (!response.ok) {
            const problem = await readApiProblem(response, log, caller);
            return {
                data: null,
                error: new ApiRequestError(response.status, problem),
                meta: { headers: response.headers },
            };
        }

        if (response.status === 204) {
            return {
                data: undefined as T,
                error: null,
                meta: { headers: response.headers },
            };
        }

        const text = await response.text();
        if (!text) {
            return {
                data: undefined as T,
                error: null,
                meta: { headers: response.headers },
            };
        }

        const data = JSON.parse(text) as T;
        return {
            data,
            error: null,
            meta: { headers: response.headers },
        };
    } catch (error) {
        log.error({ err: error, path, caller }, 'API fetch failed');
        return {
            data: null,
            error: new Error(getErrorMessage(error) ?? 'Unknown error'),
            meta: { headers: null },
        };
    }
}

/**
 * Nest call with Bearer from a valid access cookie (or an explicit token).
 * Missing/expired cookie → `ApiUnauthorizedError` (RSC should render SilentRefresh).
 */
async function apiFetchAuth<T>(path: string, init: ApiFetchInit = {}, accessToken?: string) {
    const token = accessToken ?? (await getValidAccessToken());

    if (!token) {
        return {
            data: null,
            error: new ApiUnauthorizedError(),
            meta: { headers: null },
        } as const;
    }

    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);

    return apiFetch<T>(path, { ...init, headers });
}

export { apiFetch, apiFetchAuth, ApiUnauthorizedError, ApiRequestError };
export type { ApiResult, ApiFetchInit };
