import { Transform } from 'class-transformer';

function Trim() {
    return Transform(({ value }: { value: unknown }) =>
        typeof value === 'string' ? value.trim() : value,
    );
}

/** Trim, and treat a blank string as omitted. */
function TrimToUndefined() {
    return Transform(({ value }: { value: unknown }) => {
        if (typeof value !== 'string') {
            return value;
        }
        const trimmed = value.trim();
        return trimmed.length === 0 ? undefined : trimmed;
    });
}

function TrimEach() {
    return Transform(({ value }: { value: unknown }) => {
        if (!Array.isArray(value)) {
            return value;
        }
        return value.map((item) =>
            typeof item === 'string' ? item.trim() : item,
        );
    });
}

export { Trim, TrimEach, TrimToUndefined };
