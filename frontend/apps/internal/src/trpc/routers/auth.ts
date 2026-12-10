import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { REQUEST_ID_HEADER } from '@repo/logger/schema';
import { logger } from '@/lib/logger.server';
import {
    authSignIn,
    ApiUnauthorizedError,
    isInternalAccessToken,
} from '@/lib/api/auth';
import { authMe } from '@/lib/api/auth/me';
import { clearAuthCookies, setAccessTokenCookie, setAuthCookies } from '@repo/api/auth/cookies';
import { signInSchema } from '@/validation/sign-in';
import { authenticatedProcedure, baseProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

const INVALID_CREDENTIALS = 'Invalid email or password.';
const GENERIC_ERROR = 'Something went wrong. Please try again.';

export const authRouter = createTRPCRouter({
    me: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await authMe(ctx.accessToken);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    signIn: baseProcedure.input(signInSchema).mutation(async ({ ctx, input }) => {
        const { data, error } = await authSignIn(input.email, input.password);

        if (error) {
            const requestId = ctx.headers.get(REQUEST_ID_HEADER) ?? undefined;

            if (error instanceof ApiUnauthorizedError) {
                logger.warn(
                    { request_id: requestId, reason: 'invalid_credentials' },
                    'Sign-in failed',
                );
                throw new TRPCError({
                    code: 'UNAUTHORIZED',
                    message: INVALID_CREDENTIALS,
                });
            }

            logger.error(
                { request_id: requestId, err: error, reason: 'sign_in_failed' },
                'Sign-in failed',
            );
            throw new TRPCError({
                code: 'INTERNAL_SERVER_ERROR',
                message: GENERIC_ERROR,
            });
        }

        if (!isInternalAccessToken(data.accessToken)) {
            logger.warn(
                {
                    request_id: ctx.headers.get(REQUEST_ID_HEADER) ?? undefined,
                    reason: 'non_internal_token',
                },
                'Sign-in rejected: token is not internal',
            );
            throw new TRPCError({
                code: 'UNAUTHORIZED',
                message: INVALID_CREDENTIALS,
            });
        }

        await setAuthCookies(data);
        return { ok: true as const };
    }),

    setAccessToken: authenticatedProcedure
        .input(z.object({ token: z.string().min(1) }))
        .mutation(async ({ ctx, input }) => {
            if (!isInternalAccessToken(input.token)) {
                logger.warn(
                    {
                        request_id: ctx.headers.get(REQUEST_ID_HEADER) ?? undefined,
                        reason: 'non_internal_token',
                    },
                    'Set access token rejected: token is not internal',
                );
                await clearAuthCookies();
                throw new TRPCError({ code: 'UNAUTHORIZED' });
            }

            await setAccessTokenCookie(input.token);
            return { ok: true as const };
        }),

    signOut: baseProcedure.mutation(async () => {
        await clearAuthCookies();
        return { ok: true as const };
    }),
});
