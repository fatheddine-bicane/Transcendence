import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { logger } from '@/lib/logger.server';

const DOCUMENTS_BASE = '/documents';
const component = 'internal.documents';

export type DocumentDownloadUrlResult = {
    documentId: number;
    downloadUrl: string;
};

async function getDocumentDownloadUrl(accessToken: string, documentId: number) {
    return apiFetchAuth<DocumentDownloadUrlResult>(
        `${DOCUMENTS_BASE}/${documentId}/download`,
        { method: 'GET', logger, caller: `${component}.downloadUrl` },
        accessToken,
    );
}

export { getDocumentDownloadUrl };
