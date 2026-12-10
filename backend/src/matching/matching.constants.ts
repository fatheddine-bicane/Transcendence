export const MATCH_WEIGHTS = {
    PRIMARY_CONCERN: 50,
    GENDER_MATCH: 20,
    EXPERIENCE_BONUS: 10, // if counselor has 10+ exp years
    BUDGET: 5, // if price is <= 80% of max budget
} as const;
