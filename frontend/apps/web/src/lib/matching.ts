import type { MatchedForDto } from '@/lib/api/matching';

const SUGGESTIONS_LIMIT = 5;

function formatMatchedFor(matchedFor: MatchedForDto | null): string | null {
    if (matchedFor == null) return null;
    return [matchedFor.concern, ...matchedFor.languages].filter(Boolean).join(' • ');
}

export { SUGGESTIONS_LIMIT, formatMatchedFor };
