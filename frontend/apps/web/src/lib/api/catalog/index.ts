import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { logger } from '@/lib/logger.server';

const CATALOG_BASE = '/catalog';

export type CatalogItemDto = {
    id: number;
    name: string;
};

export type ListSpecialtiesResult = {
    specialties: CatalogItemDto[];
};

export type ListLanguagesResult = {
    languages: CatalogItemDto[];
};

const component = 'web.catalog';

async function listSpecialties(accessToken: string, lang?: string) {
    return apiFetchAuth<ListSpecialtiesResult>(
        `${CATALOG_BASE}/specialties`,
        { method: 'GET', logger, caller: `${component}.specialties`, lang },
        accessToken,
    );
}

async function listLanguages(accessToken: string, lang?: string) {
    return apiFetchAuth<ListLanguagesResult>(
        `${CATALOG_BASE}/languages`,
        { method: 'GET', logger, caller: `${component}.languages`, lang },
        accessToken,
    );
}

export { listSpecialties, listLanguages };
