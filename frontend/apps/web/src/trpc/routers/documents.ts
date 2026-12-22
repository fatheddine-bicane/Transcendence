import { z } from 'zod';
import {
    confirmDocumentUploaded,
    deleteDocument,
    listDocuments,
    requestUploadUrl,
} from '@/lib/api/documents';
import { requestUploadUrlSchema } from '@/validation/counselor-onboarding';
import { authenticatedProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

export const documentsRouter = createTRPCRouter({
    profilePicture: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await listDocuments(ctx.accessToken, 'PROFILE_PICTURE', ctx.locale);
        if (error) mapApiError(error);
        return data.documents[0]?.documentId ?? null;
    }),

    delete: authenticatedProcedure
        .input(z.object({ documentId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await deleteDocument(
                ctx.accessToken,
                input.documentId,
                ctx.locale,
            );
            if (error) mapApiError(error);
            return data;
        }),

    approval: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await listDocuments(ctx.accessToken, 'APPROVAL', ctx.locale);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    requestUploadUrl: authenticatedProcedure
        .input(requestUploadUrlSchema)
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await requestUploadUrl(ctx.accessToken, input, ctx.locale);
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
});
