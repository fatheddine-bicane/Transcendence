import {
    document_status,
    document_type,
} from '../../generated/prisma/enums.js';

export interface PendingDocument {
    documentId: number;
    documentType: document_type;
    objectKey: string;
    name: string | null;
    appointmentId: number | null;
}

export interface RequestUploadUrlResponse {
    documentId: number;
    uploadUrl: string;
}

export interface ConfirmUploadResponse {
    documentId: number;
    status: document_status;
}

export interface DownloadUrlResponse {
    documentId: number;
    downloadUrl: string;
}

export interface DeleteDocumentResponse {
    documentId: number;
}

export interface DocumentListItem {
    documentId: number;
    name: string | null;
    documentType: document_type;
    appointmentId: number | null;
}

export interface GetDocumentsResponse {
    documents: DocumentListItem[];
    nextSkip: number | null;
}
