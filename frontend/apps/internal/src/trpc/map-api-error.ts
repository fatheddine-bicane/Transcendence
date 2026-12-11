import { TRPCError } from '@trpc/server';
import { ApiRequestError, ApiUnauthorizedError } from '@repo/api/fetch';

const GENERIC_ERROR = 'Something went wrong. Please try again.';

function mapApiError(error: unknown, fallbackMessage = GENERIC_ERROR): never {
    if (error instanceof ApiUnauthorizedError) {
        throw new TRPCError({ code: 'UNAUTHORIZED', cause: error });
    }

    if (!(error instanceof ApiRequestError)) {
        throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: fallbackMessage,
            cause: error,
        });
    }

    // Validation `errors` stay on `cause` for callers that need field-level detail.
    const message = error.detail ?? error.title;

    switch (error.status) {
        case 400:
            throw new TRPCError({
                code: 'BAD_REQUEST',
                message: message ?? 'Invalid request.',
                cause: error,
            });
        case 403:
            throw new TRPCError({
                code: 'FORBIDDEN',
                message: message ?? 'You do not have permission to do that.',
                cause: error,
            });
        case 404:
            throw new TRPCError({
                code: 'NOT_FOUND',
                message: message ?? 'Not found.',
                cause: error,
            });
        case 409:
            throw new TRPCError({
                code: 'CONFLICT',
                message: message ?? 'This action conflicts with the current state.',
                cause: error,
            });
        default:
            throw new TRPCError({
                code: 'INTERNAL_SERVER_ERROR',
                message: message ?? fallbackMessage,
                cause: error,
            });
    }
}

export { mapApiError, GENERIC_ERROR };
