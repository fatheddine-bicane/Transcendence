import { UserType } from '../../users/enums/user-type.enum.js';

export function extractBearerToken(
    authorizationHeader: string | undefined,
): string | undefined {
    if (!authorizationHeader) {
        return undefined;
    }

    const [type, token] = authorizationHeader.split(' ');
    if (type !== 'Bearer' || !token) {
        return undefined;
    }

    return token;
}

export function parseUserIdFromSub(
    sub: string | undefined,
): number | undefined {
    if (sub === undefined || sub === '') {
        return undefined;
    }

    const userId = Number(sub);
    if (!Number.isInteger(userId)) {
        return undefined;
    }

    return userId;
}
export function parseAccessTokenClaims(
    payload: unknown,
): { userId: number; userType: UserType } | undefined {
    if (
        !payload ||
        typeof payload !== 'object' ||
        !('sub' in payload) ||
        typeof payload.sub !== 'string' ||
        !('user_type' in payload) ||
        'purpose' in payload ||
        'jti' in payload ||
        'family' in payload
    ) {
        return undefined;
    }

    const userType = payload.user_type;
    if (
        userType !== UserType.COUNSELOR &&
        userType !== UserType.PATIENT &&
        userType !== UserType.INTERNAL
    ) {
        return undefined;
    }

    const userId = parseUserIdFromSub(payload.sub);
    if (userId === undefined || userId <= 0 || userId > 2_147_483_647) {
        return undefined;
    }

    return { userId, userType };
}
