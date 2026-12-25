import { UnauthorizedException } from '@nestjs/common';

export const UNAUTHORIZED_REASON = {
    INVALID_ACCESS_TOKEN: 'INVALID_ACCESS_TOKEN',
    INVALID_REFRESH_TOKEN: 'INVALID_REFRESH_TOKEN',
} as const;

export type UnauthorizedReason =
    (typeof UNAUTHORIZED_REASON)[keyof typeof UNAUTHORIZED_REASON];

const UNAUTHORIZED_REASON_SYMBOL = Symbol('unauthorized_reason');

type TaggedUnauthorizedException = UnauthorizedException & {
    [UNAUTHORIZED_REASON_SYMBOL]?: UnauthorizedReason;
};

/**
 * Attaches an internal unauthorized reason tag to an UnauthorizedException
 * without altering its HTTP response body or status.
 */
export function withUnauthorizedReason<T extends UnauthorizedException>(
    exception: T,
    reason: UnauthorizedReason,
): T {
    (exception as TaggedUnauthorizedException)[UNAUTHORIZED_REASON_SYMBOL] =
        reason;
    return exception;
}

/**
 * Reads the internal unauthorized reason tag from an exception, or returns null
 * for any other exception or untagged UnauthorizedException.
 */
export function getUnauthorizedReason(
    exception: unknown,
): UnauthorizedReason | null {
    if (!(exception instanceof UnauthorizedException)) {
        return null;
    }

    return (
        (exception as TaggedUnauthorizedException)[
            UNAUTHORIZED_REASON_SYMBOL
        ] ?? null
    );
}
