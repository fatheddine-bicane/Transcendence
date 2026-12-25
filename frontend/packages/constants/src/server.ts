import 'server-only';

export const ACCESS_TOKEN_COOKIE = 'accessToken';
export const REFRESH_TOKEN_COOKIE = 'refreshToken';

/** Matches Nest JwtModule `signOptions.expiresIn` (`2h`). */
export const ACCESS_TOKEN_MAX_AGE_SECONDS = 60 * 60 * 2;

/** Matches Nest refresh JWT lifetime (7 days). */
export const REFRESH_TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
