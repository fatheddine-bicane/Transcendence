const SUPPORTED_LANGUAGES = ['ar', 'en', 'es', 'fr'] as const;

type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

function isSupportedLanguage(value: unknown): value is SupportedLanguage {
    return (
        typeof value === 'string' &&
        (SUPPORTED_LANGUAGES as readonly string[]).includes(value)
    );
}

function resolveLanguage(raw: unknown): SupportedLanguage {
    return isSupportedLanguage(raw) ? raw : DEFAULT_LANGUAGE;
}

export {
    DEFAULT_LANGUAGE,
    SUPPORTED_LANGUAGES,
    isSupportedLanguage,
    resolveLanguage,
    type SupportedLanguage,
};
