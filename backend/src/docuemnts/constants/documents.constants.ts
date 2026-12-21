import { document_type } from '../../generated/prisma/enums.js';

export const MAX_DOCUMENT_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_DOCUMENTS_PAGE_SIZE = 20;

export const ALLOWED_IMAGE_MIME_TYPES = {
    'image/jpeg': 'jpeg',
    'image/png': 'png',
} as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = {
    'application/pdf': 'pdf',
    ...ALLOWED_IMAGE_MIME_TYPES,
} as const;

export type AllowedDocumentMimeType = keyof typeof ALLOWED_DOCUMENT_MIME_TYPES;

export enum DocumentFilterType {
    THERAPY_WORKSPACE = 'THERAPY_WORKSPACE',
    APPROVAL = 'APPROVAL',
    PROFILE_PICTURE = 'PROFILE_PICTURE',
}

export const APPROVAL_DOCUMENT_TYPES: document_type[] = [
    document_type.PROFESSIONAL_LICENCE,
    document_type.ID_CARD,
    document_type.BACKGROUND_CHECK,
];
