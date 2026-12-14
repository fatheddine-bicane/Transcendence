import type { MatchedForDto } from '@/lib/api/matching';
import type { ListCounselorsInput } from '@/validation/list-counselors';
import { DEFAULT_PAGE } from '@/validation/pagination';

const SUGGESTIONS_LIMIT = 5;

/** Curated matches only on the unfiltered first page (sort/pageSize alone still show them). */
function shouldShowSuggestedMatches(filters: ListCounselorsInput) {
    return (
        !filters.q &&
        filters.languageId == null &&
        filters.specialtyId == null &&
        filters.minPrice == null &&
        filters.maxPrice == null &&
        filters.page === DEFAULT_PAGE
    );
}

function formatMatchedFor(matchedFor: MatchedForDto | null): string | null {
    if (matchedFor == null) return null;
    return [matchedFor.concern, ...matchedFor.languages].filter(Boolean).join(' • ');
}

export { SUGGESTIONS_LIMIT, formatMatchedFor, shouldShowSuggestedMatches };
