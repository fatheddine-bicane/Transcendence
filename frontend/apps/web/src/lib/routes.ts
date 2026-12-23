import {
    LIST_COUNSELORS_QUERY_DEFAULTS,
    LIST_COUNSELORS_QUERY_KEYS,
    type ListCounselorsInput,
} from '@/validation/list-counselors';
import { appendQueryParams } from '@/validation/query';

type CounselorsListParams = Partial<ListCounselorsInput>;

function counselorsList(params: CounselorsListParams = {}) {
    const search = new URLSearchParams();
    appendQueryParams(search, params, LIST_COUNSELORS_QUERY_KEYS, LIST_COUNSELORS_QUERY_DEFAULTS);
    const query = search.toString();
    return query ? `/dashboard/counselors?${query}` : '/dashboard/counselors';
}

const routes = {
    dashboard: '/dashboard',
    profile: '/dashboard/profile',
    appointment: (id: number | string) => `/dashboard/appointments/${id}`,
    counselors: '/dashboard/counselors',
    counselorsList,
    counselor: (id: number) => `/dashboard/counselors/${id}`,
    preferences: '/dashboard/preferences',
    availability: '/dashboard/availability',
} as const;

export { routes };
export type { CounselorsListParams };
