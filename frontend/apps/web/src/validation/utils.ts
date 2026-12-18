function asSingle(value: unknown) {
    return Array.isArray(value) ? value[0] : value;
}

function emptyToUndefined(value: unknown) {
    const single = asSingle(value);
    if (single == null) {
        return undefined;
    }
    if (typeof single === 'string' && single.trim() === '') {
        return undefined;
    }
    return single;
}

export { asSingle, emptyToUndefined };
