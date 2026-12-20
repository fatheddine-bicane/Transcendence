import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { withQuery } from '@repo/api/query';
import { logger } from '@/lib/logger.server';
import type { RequestApprovalUploadUrlInput } from '@/validation/counselor-onboarding';
import type {
    ConfirmUploadResult,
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

export {
    listApprovalDocuments,
    requestApprovalUploadUrl,
    confirmDocumentUploaded,
};
export type {
    ConfirmUploadResult,
    DocumentListItemDto,
    ListDocumentsResult,
    RequestUploadUrlResult,
} from './types';
