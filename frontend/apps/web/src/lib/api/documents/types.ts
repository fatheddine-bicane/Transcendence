import type { CounselorApprovalDocumentType } from '@/lib/api/counselors/types';

export type DocumentListItemDto = {
    documentId: number;
    name: string | null;
    documentType: CounselorApprovalDocumentType | 'THERAPY_WORKSPACE' | 'PROFILE_PICTURE';
    appointmentId: number | null;
};

export type ListDocumentsResult = {
    documents: DocumentListItemDto[];
    nextSkip: number | null;
};

export type RequestUploadUrlResult = {
    documentId: number;
    uploadUrl: string;
};

export type ConfirmUploadResult = {
    documentId: number;
    status: 'PENDING' | 'UPLOADED';
};

export type DownloadUrlResult = {
    documentId: number;
    downloadUrl: string;
};
