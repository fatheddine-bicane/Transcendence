import { z } from 'zod';
import {
    confirmDocumentUploaded,
    deleteDocument,
    getDocumentDownloadUrl,
    listApprovalDocuments,
    requestApprovalUploadUrl,
    requestProfilePictureUploadUrl,
} from '@/lib/api/documents';
import {
    MAX_DOCUMENT_SIZE_BYTES,
    requestApprovalUploadUrlSchema,
} from '@/validation/counselor-onboarding';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

export const documentsRouter = createTRPCRouter({
    approval: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await listApprovalDocuments(
            ctx.accessToken,
            0,
            ctx.locale,
        );
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    requestUploadUrl: authenticatedProcedure
        .input(requestApprovalUploadUrlSchema)
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await requestApprovalUploadUrl(
                ctx.accessToken,
                input,
                ctx.locale,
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
                ctx.locale,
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
                fileSize: z.number().int().positive().max(MAX_DOCUMENT_SIZE_BYTES - 1),
            }),
        )
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await requestProfilePictureUploadUrl(
                ctx.accessToken,
                input,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    downloadUrl: authenticatedProcedure
        .input(z.object({ documentId: z.number().int().positive() }))
        .query(async ({ ctx, input }) => {
            const { data, error } = await getDocumentDownloadUrl(
                ctx.accessToken,
                input.documentId,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return data;
        }),

    remove: authenticatedProcedure
        .input(z.object({ documentId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { error } = await deleteDocument(
                ctx.accessToken,
                input.documentId,
                ctx.locale,
            );
            if (error) {
                mapApiError(error);
            }
            return { ok: true as const };
        }),
});
