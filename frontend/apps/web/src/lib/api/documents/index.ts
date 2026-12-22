import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';
import type { RequestUploadUrlInput } from '@/validation/counselor-onboarding';
import type { ConfirmUploadResult, ListDocumentsResult, RequestUploadUrlResult } from './types';

const DOCUMENTS_BASE = '/documents';
const component = 'web.documents';

async function listDocuments(
    accessToken: string,
    docType: 'APPROVAL' | 'PROFILE_PICTURE',
    lang?: string,
) {
    return apiFetchAuth<ListDocumentsResult>(
        withQuery(DOCUMENTS_BASE, { docType }),
        { method: 'GET', logger, caller: `${component}.list`, lang },
        accessToken,
    );
}

async function requestUploadUrl(accessToken: string, body: RequestUploadUrlInput, lang?: string) {
    return apiFetchAuth<RequestUploadUrlResult>(
        DOCUMENTS_BASE,
        { method: 'POST', body, logger, caller: `${component}.requestUploadUrl`, lang },
        accessToken,
    );
}

async function confirmDocumentUploaded(accessToken: string, documentId: number, lang?: string) {
    return apiFetchAuth<ConfirmUploadResult>(
        `${DOCUMENTS_BASE}/${documentId}/uploaded`,
        { method: 'POST', body: {}, logger, caller: `${component}.confirmUploaded`, lang },
        accessToken,
    );
}

async function deleteDocument(accessToken: string, documentId: number, lang?: string) {
    return apiFetchAuth<{ documentId: number }>(
        `${DOCUMENTS_BASE}/${documentId}`,
        { method: 'DELETE', body: {}, logger, caller: `${component}.delete`, lang },
        accessToken,
    );
}

export { deleteDocument, listDocuments, requestUploadUrl, confirmDocumentUploaded };
export type {
    ConfirmUploadResult,
    DocumentListItemDto,
    ListDocumentsResult,
    RequestUploadUrlResult,
} from './types';
