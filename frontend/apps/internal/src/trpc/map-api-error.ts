import { TRPCError } from '@trpc/server';
import { ApiRequestError, ApiUnauthorizedError } from '@repo/api/fetch';

const GENERIC_ERROR = 'Something went wrong. Please try again.';

function mapApiError(error: unknown, fallbackMessage = GENERIC_ERROR): never {
    if (error instanceof ApiUnauthorizedError) {
        throw new TRPCError({ code: 'UNAUTHORIZED' });
    }

    if (!(error instanceof ApiRequestError)) {
        throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: fallbackMessage,
        });
    }

    switch (error.status) {
        case 400:
            throw new TRPCError({
                code: 'BAD_REQUEST',
                message: 'Invalid request.',
            });
        case 403:
            throw new TRPCError({
                code: 'FORBIDDEN',
                message: 'You do not have permission to do that.',
            });
        case 404:
            throw new TRPCError({
                code: 'NOT_FOUND',
                message: 'Not found.',
            });
        case 409:
            throw new TRPCError({
                code: 'CONFLICT',
                message: 'This action conflicts with the current state.',
            });
        default:
            throw new TRPCError({
                code: 'INTERNAL_SERVER_ERROR',
                message: fallbackMessage,
            });
    }
}

export { mapApiError, GENERIC_ERROR };
