import { z } from 'zod';
import {
    confirmDocumentUploaded,
    deleteDocument,
    getDocumentDownloadUrl,
    requestProfilePictureUploadUrl,
} from '@/lib/api/documents';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

const MAX_PROFILE_PICTURE_BYTES = 10 * 1024 * 1024;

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

    getDownloadUrl: authenticatedProcedure
        .input(z.object({ documentId: z.number().int().positive() }))
        .query(async ({ ctx, input }) => {
            const { data, error } = await getDocumentDownloadUrl(
                ctx.accessToken,
                input.documentId,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    requestProfilePictureUploadUrl: authenticatedProcedure
        .input(
            z.object({
                name: z.string().trim().min(1).max(255),
                fileType: z.enum(['image/jpeg', 'image/png']),
                fileSize: z.number().int().positive().max(MAX_PROFILE_PICTURE_BYTES - 1),
            }),
        )
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await requestProfilePictureUploadUrl(
                ctx.accessToken,
                input,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    confirmUploaded: authenticatedProcedure
        .input(z.object({ documentId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await confirmDocumentUploaded(
                ctx.accessToken,
                input.documentId,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    remove: authenticatedProcedure
        .input(z.object({ documentId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { error } = await deleteDocument(ctx.accessToken, input.documentId);
            if (error) {
                mapApiError(error);
            }
            return { ok: true as const };
        }),
});
