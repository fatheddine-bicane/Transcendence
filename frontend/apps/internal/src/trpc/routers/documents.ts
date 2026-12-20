import { z } from 'zod';
import { getDocumentDownloadUrl } from '@/lib/api/documents';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

export const documentsRouter = createTRPCRouter({
    downloadUrl: authenticatedProcedure
        .input(z.object({ documentId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await getDocumentDownloadUrl(
                ctx.accessToken,
                input.documentId,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),
});
