import { z } from 'zod';

export const APPROVAL_DOCUMENT_TYPES = [
    'PROFESSIONAL_LICENCE',
    'ID_CARD',
    'BACKGROUND_CHECK',
] as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;

export const MAX_DOCUMENT_SIZE_BYTES = 50 * 1024 * 1024;

export const applicationChangesSchema = z.object({
    professionalTitle: z.string().trim().min(1).max(150).optional(),
    licenseNumber: z.string().trim().min(1).max(100).optional(),
    city: z.string().trim().min(1).max(150).optional(),
    specialtyIds: z.array(z.number().int().positive()).min(1).optional(),
    otherSpecialties: z.string().trim().optional(),
    languageIds: z.array(z.number().int().positive()).min(1).optional(),
    price: z.number().positive().max(99_999_999.99).optional(),
    expYears: z.number().int().min(0).max(2_147_483_647).optional(),
});

export const submitCounselorReviewSchema = applicationChangesSchema.extend({
    credentialsConfirmed: z.literal(true),
    privacyPolicyAccepted: z.literal(true),
});

export const requestApprovalUploadUrlSchema = z.object({
    documentType: z.enum(APPROVAL_DOCUMENT_TYPES),
    name: z.string().trim().min(1).max(255).optional(),
    fileType: z.enum(ALLOWED_DOCUMENT_MIME_TYPES),
    fileSize: z
        .number()
        .int()
        .min(1)
        .max(MAX_DOCUMENT_SIZE_BYTES - 1),
});

export const requestUploadUrlSchema = z.union([
    requestApprovalUploadUrlSchema,
    z.object({
        documentType: z.literal('PROFILE_PICTURE'),
        fileType: z.enum(['image/png', 'image/jpeg']),
        fileSize: requestApprovalUploadUrlSchema.shape.fileSize,
    }),
]);

export type ApplicationChangesInput = z.infer<typeof applicationChangesSchema>;
export type SubmitCounselorReviewInput = z.infer<typeof submitCounselorReviewSchema>;
export type RequestUploadUrlInput = z.infer<typeof requestUploadUrlSchema>;
