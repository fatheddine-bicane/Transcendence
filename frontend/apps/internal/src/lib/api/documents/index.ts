import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { logger } from '@/lib/logger.server';

const DOCUMENTS_BASE = '/documents';
const component = 'internal.documents';

export type DocumentDownloadUrlResult = {
    documentId: number;
    downloadUrl: string;
};

export type RequestUploadUrlResult = {
    documentId: number;
    uploadUrl: string;
};

export type ConfirmUploadResult = {
    documentId: number;
    status: 'PENDING' | 'UPLOADED';
};

export type RequestProfilePictureUploadInput = {
    name: string;
    fileType: 'image/jpeg' | 'image/png';
    fileSize: number;
};

async function getDocumentDownloadUrl(accessToken: string, documentId: number) {
    return apiFetchAuth<DocumentDownloadUrlResult>(
        `${DOCUMENTS_BASE}/${documentId}/download`,
        { method: 'GET', logger, caller: `${component}.downloadUrl` },
        accessToken,
    );
}

async function requestProfilePictureUploadUrl(
    accessToken: string,
    body: RequestProfilePictureUploadInput,
) {
    return apiFetchAuth<RequestUploadUrlResult>(
        DOCUMENTS_BASE,
        {
            method: 'POST',
            body: { ...body, documentType: 'PROFILE_PICTURE' },
            logger,
            caller: `${component}.requestProfilePictureUploadUrl`,
        },
        accessToken,
    );
}

async function confirmDocumentUploaded(accessToken: string, documentId: number) {
    return apiFetchAuth<ConfirmUploadResult>(
        `${DOCUMENTS_BASE}/${documentId}/uploaded`,
        { method: 'POST', body: {}, logger, caller: `${component}.confirmUploaded` },
        accessToken,
    );
}

async function deleteDocument(accessToken: string, documentId: number) {
    return apiFetchAuth<void>(
        `${DOCUMENTS_BASE}/${documentId}`,
        { method: 'DELETE', body: {}, logger, caller: `${component}.delete` },
        accessToken,
    );
}

export {
    confirmDocumentUploaded,
    deleteDocument,
    getDocumentDownloadUrl,
    requestProfilePictureUploadUrl,
};
