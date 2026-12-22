import type { Prisma } from '../generated/prisma/client.js';

// Pictures belong to users, including accounts without a profiles row.
export const profilePictureSelect = {
    where: { document_type: 'PROFILE_PICTURE', status: 'UPLOADED' },
    orderBy: { id: 'desc' },
    take: 1,
    select: { id: true },
} satisfies Prisma.documentsFindManyArgs;
