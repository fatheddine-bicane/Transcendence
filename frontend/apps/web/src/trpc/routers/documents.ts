import { z } from 'zod';
import {
    confirmDocumentUploaded,
    listApprovalDocuments,
    requestApprovalUploadUrl,
} from '@/lib/api/documents';
import { requestApprovalUploadUrlSchema } from '@/validation/counselor-onboarding';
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
});
