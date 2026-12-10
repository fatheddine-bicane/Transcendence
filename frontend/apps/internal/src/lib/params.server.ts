import 'server-only';

import { notFound } from 'next/navigation';

/** Parse a dynamic route segment as a positive integer, or `notFound()`. */
function requirePositiveIntId(raw: string): number {
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) {
        notFound();
    }
    return id;
}

export { requirePositiveIntId };
