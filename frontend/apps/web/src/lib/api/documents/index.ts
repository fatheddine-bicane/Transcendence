import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';
import type { RequestApprovalUploadUrlInput } from '@/validation/counselor-onboarding';
import type {
    ConfirmUploadResult,
    DownloadUrlResult,
    ListDocumentsResult,
    RequestUploadUrlResult,
} from './types';

const DOCUMENTS_BASE = '/documents';
const component = 'web.documents';

async function listApprovalDocuments(accessToken: string, skip = 0, lang?: string) {
    return apiFetchAuth<ListDocumentsResult>(
        withQuery(DOCUMENTS_BASE, { docType: 'APPROVAL', skip }),
        { method: 'GET', logger, caller: `${component}.listApproval`, lang },
        accessToken,
    );
}

async function requestApprovalUploadUrl(
    accessToken: string,
    body: RequestApprovalUploadUrlInput,
    lang?: string,
) {
    return apiFetchAuth<RequestUploadUrlResult>(
        DOCUMENTS_BASE,
        { method: 'POST', body, logger, caller: `${component}.requestUploadUrl`, lang },
        accessToken,
    );
}

async function confirmDocumentUploaded(
    accessToken: string,
    documentId: number,
    lang?: string,
) {
    return apiFetchAuth<ConfirmUploadResult>(
        `${DOCUMENTS_BASE}/${documentId}/uploaded`,
        { method: 'POST', body: {}, logger, caller: `${component}.confirmUploaded`, lang },
        accessToken,
    );
}

type RequestProfilePictureUploadInput = {
    name: string;
    fileType: 'image/jpeg' | 'image/png';
    fileSize: number;
};

async function requestProfilePictureUploadUrl(
    accessToken: string,
    body: RequestProfilePictureUploadInput,
    lang?: string,
) {
    return apiFetchAuth<RequestUploadUrlResult>(
        DOCUMENTS_BASE,
        {
            method: 'POST',
            body: { ...body, documentType: 'PROFILE_PICTURE' },
            logger,
            caller: `${component}.requestProfilePictureUploadUrl`,
            lang,
        },
        accessToken,
    );
}

async function getDocumentDownloadUrl(
    accessToken: string,
    documentId: number,
    lang?: string,
) {
    return apiFetchAuth<DownloadUrlResult>(
        `${DOCUMENTS_BASE}/${documentId}/download`,
        { method: 'GET', logger, caller: `${component}.downloadUrl`, lang },
        accessToken,
    );
}

async function deleteDocument(
    accessToken: string,
    documentId: number,
    lang?: string,
) {
    return apiFetchAuth<void>(
        `${DOCUMENTS_BASE}/${documentId}`,
        { method: 'DELETE', body: {}, logger, caller: `${component}.delete`, lang },
        accessToken,
    );
}

export {
    listApprovalDocuments,
    requestApprovalUploadUrl,
    requestProfilePictureUploadUrl,
    confirmDocumentUploaded,
    getDocumentDownloadUrl,
    deleteDocument,
};
export type {
    ConfirmUploadResult,
    DocumentListItemDto,
    DownloadUrlResult,
    ListDocumentsResult,
    RequestUploadUrlResult,
} from './types';
export type { RequestProfilePictureUploadInput };
