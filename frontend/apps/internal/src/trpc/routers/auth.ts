import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { REQUEST_ID_HEADER } from '@repo/logger/schema';
import { logger } from '@/lib/logger.server';
import {
    authChangePassword,
    authCreateProfile,
    authProfile,
    authSignIn,
    authSignOut,
    authUpdatePassword,
    authUpdateProfile,
    ApiRequestError,
    ApiUnauthorizedError,
    isInternalAccessToken,
} from '@/lib/api/auth';
import { authMe } from '@/lib/api/auth/me';
import {
    clearAuthCookies,
    getAccessTokenCookie,
    getRefreshTokenCookie,
    setAccessTokenCookie,
    setAuthCookies,
} from '@repo/api/auth/cookies';
import { changePasswordSchema } from '@/validation/change-password';
import { updatePasswordSchema, updateProfileSchema } from '@/validation/profile';
import { signInSchema } from '@/validation/sign-in';
import { authenticatedProcedure, baseProcedure, createTRPCRouter } from '@/trpc/init';
import { mapApiError } from '@/trpc/map-api-error';

const INVALID_CREDENTIALS = 'Invalid email or password.';

export const authRouter = createTRPCRouter({
    me: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await authMe(ctx.accessToken);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    profile: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await authProfile(ctx.accessToken);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    updateProfile: authenticatedProcedure
        .input(updateProfileSchema)
        .mutation(async ({ ctx, input }) => {
            const payload = {
                firstName: input.firstName,
                lastName: input.lastName,
                gender: input.gender || null,
                bio: input.bio || null,
            };

            const updated = await authUpdateProfile(ctx.accessToken, payload);
            if (!updated.error) {
                return updated.data;
            }

            if (updated.error instanceof ApiRequestError && updated.error.status === 404) {
                const created = await authCreateProfile(ctx.accessToken, payload);
                if (created.error) {
                    mapApiError(created.error);
                }
                return created.data;
            }

            mapApiError(updated.error);
        }),

    updatePassword: authenticatedProcedure
        .input(updatePasswordSchema)
        .mutation(async ({ ctx, input }) => {
            const { error } = await authUpdatePassword(
                ctx.accessToken,
                input.currentPassword,
                input.newPassword,
            );
            if (error) {
                mapApiError(error);
            }
            return { ok: true as const };
        }),

    signIn: baseProcedure.input(signInSchema).mutation(async ({ ctx, input }) => {
        const { data, error } = await authSignIn(input.email, input.password);

        if (error) {
            if (error instanceof ApiUnauthorizedError) {
                logger.warn(
                    {
                        request_id: ctx.headers.get(REQUEST_ID_HEADER) ?? undefined,
                        reason: 'invalid_credentials',
                    },
                    'Sign-in failed',
                );
                throw new TRPCError({
                    code: 'UNAUTHORIZED',
                    message: INVALID_CREDENTIALS,
                });
            }

            mapApiError(error);
        }

        if (data.mustChangePassword) {
            return {
                mustChangePassword: true as const,
                changePasswordToken: data.changePasswordToken,
            };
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

    changePassword: baseProcedure
        .input(changePasswordSchema.and(z.object({ token: z.string().min(1) })))
        .mutation(async ({ ctx, input }) => {
            const { error } = await authChangePassword(input.token, input.newPassword);

            if (error) {
                const requestId = ctx.headers.get(REQUEST_ID_HEADER) ?? undefined;

                if (error instanceof ApiUnauthorizedError) {
                    logger.warn(
                        { request_id: requestId, reason: 'invalid_change_password_token' },
                        'Change password failed',
                    );
                    throw new TRPCError({
                        code: 'UNAUTHORIZED',
                        message: 'This password reset link is invalid or expired. Sign in again.',
                    });
                }

                logger.error(
                    { request_id: requestId, err: error, reason: 'change_password_failed' },
                    'Change password failed',
                );
                mapApiError(error);
            }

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

    signOut: baseProcedure.mutation(async ({ ctx }) => {
        const [refreshToken, accessToken] = await Promise.all([
            getRefreshTokenCookie(),
            getAccessTokenCookie(),
        ]);

        if (refreshToken && accessToken) {
            const { error } = await authSignOut(refreshToken, accessToken);
            if (error) {
                logger.warn(
                    {
                        request_id: ctx.headers.get(REQUEST_ID_HEADER) ?? undefined,
                        err: error,
                        reason: 'logout_api_failed',
                    },
                    'Nest logout failed; clearing local cookies anyway',
                );
            }
        }

        await clearAuthCookies();
        return { ok: true as const };
    }),
});
