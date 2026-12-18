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
