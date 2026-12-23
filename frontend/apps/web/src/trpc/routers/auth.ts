import { TRPCError } from '@trpc/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { REQUEST_ID_HEADER } from '@repo/logger/schema';
import { logger } from '@/lib/logger.server';
import {
    authCreateProfile,
    authProfile,
    authSignIn,
    authSignOut,
    authSignUp,
    authUpdatePassword,
    authUpdateProfile,
    getAccessTokenUserId,
    ApiRequestError,
    ApiUnauthorizedError,
    isWebAccessToken,
} from '@/lib/api/auth';
import {
    clearAuthCookies,
    getAccessTokenCookie,
    getRefreshTokenCookie,
    setAccessTokenCookie,
    setAuthCookies,
} from '@repo/api/auth/cookies';
import { createSignInSchema, signInInputSchema } from '@/validation/sign-in';
import {
    createUpdatePasswordSchema,
    createUpdateProfileSchema,
    updatePasswordInputSchema,
    updateProfileInputSchema,
} from '@/validation/profile';
import {
    SIGN_UP_USER_TYPES,
    createSignUpSchema,
    signUpInputSchema,
} from '@/validation/sign-up';
import { authenticatedProcedure, baseProcedure, createTRPCRouter } from '@/trpc/init';
import { localizedInput } from '@/trpc/localized-input';

export const authRouter = createTRPCRouter({
    me: authenticatedProcedure.query(({ ctx }) => ({
        id: getAccessTokenUserId(ctx.accessToken),
    })),

    profile: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await authProfile(ctx.accessToken, ctx.locale);
        if (error) {
            throw new TRPCError({
                code:
                    error instanceof ApiUnauthorizedError
                        ? 'UNAUTHORIZED'
                        : 'INTERNAL_SERVER_ERROR',
                message: error.message,
            });
        }
        return data;
    }),

    updateProfile: authenticatedProcedure
        .use(localizedInput(createUpdateProfileSchema))
        .input(updateProfileInputSchema)
        .mutation(async ({ ctx, input }) => {
            const payload = {
                firstName: input.firstName,
                lastName: input.lastName,
                gender: input.gender || null,
                bio: input.bio || null,
            };

            const updated = await authUpdateProfile(ctx.accessToken, payload, ctx.locale);
            if (!updated.error) {
                return updated.data;
            }

            if (updated.error instanceof ApiRequestError && updated.error.status === 404) {
                const created = await authCreateProfile(ctx.accessToken, payload, ctx.locale);
                if (!created.error) {
                    return created.data;
                }
                throw new TRPCError({
                    code:
                        created.error instanceof ApiUnauthorizedError
                            ? 'UNAUTHORIZED'
                            : 'BAD_REQUEST',
                    message: created.error.message,
                });
            }

            throw new TRPCError({
                code:
                    updated.error instanceof ApiUnauthorizedError
                        ? 'UNAUTHORIZED'
                        : 'BAD_REQUEST',
                message: updated.error.message,
            });
        }),

    updatePassword: authenticatedProcedure
        .use(localizedInput(createUpdatePasswordSchema))
        .input(updatePasswordInputSchema)
        .mutation(async ({ ctx, input }) => {
            const { error } = await authUpdatePassword(
                ctx.accessToken,
                input.currentPassword,
                input.newPassword,
                ctx.locale,
            );
            if (error) {
                throw new TRPCError({
                    code:
                        error instanceof ApiUnauthorizedError
                            ? 'UNAUTHORIZED'
                            : 'BAD_REQUEST',
                    message: error.message,
                });
            }
            return { ok: true as const };
        }),

    signIn: baseProcedure
        .use(localizedInput(createSignInSchema))
        .input(signInInputSchema)
        .mutation(async ({ ctx, input }) => {
            const t = await getTranslations({
                locale: ctx.locale,
                namespace: 'signInPage',
            });
            const requestId = ctx.headers.get(REQUEST_ID_HEADER) ?? undefined;

            const { data, error } = await authSignIn(
                input.email,
                input.password,
                ctx.locale,
            );

            if (error) {
                if (error instanceof ApiUnauthorizedError) {
                    logger.warn(
                        { request_id: requestId, reason: 'invalid_credentials' },
                        'Sign-in failed',
                    );
                    throw new TRPCError({
                        code: 'UNAUTHORIZED',
                        message: t('invalidCredentials'),
                    });
                }

                logger.error(
                    { request_id: requestId, err: error, reason: 'sign_in_failed' },
                    'Sign-in failed',
                );
                throw new TRPCError({
                    code: 'INTERNAL_SERVER_ERROR',
                    message: t('genericError'),
                });
            }

            if (!isWebAccessToken(data.accessToken)) {
                logger.warn(
                    { request_id: requestId, reason: 'non_web_token' },
                    'Sign-in rejected: token is not patient or counselor',
                );
                throw new TRPCError({
                    code: 'UNAUTHORIZED',
                    message: t('invalidCredentials'),
                });
            }

            await setAuthCookies(data);
            return { ok: true };
        }),

    signUp: baseProcedure
        .use(localizedInput(createSignUpSchema))
        .input(
            signUpInputSchema.extend({
                userType: z.enum(SIGN_UP_USER_TYPES).default('patient'),
            }),
        )
        .mutation(async ({ ctx, input }) => {
            const t = await getTranslations({
                locale: ctx.locale,
                namespace: 'signUpPage',
            });
            const requestId = ctx.headers.get(REQUEST_ID_HEADER) ?? undefined;

            const { data, error } = await authSignUp(
                {
                    userType: input.userType,
                    firstName: input.firstName,
                    lastName: input.lastName,
                    email: input.email,
                    phone: input.phone,
                    city: input.city,
                    password: input.password,
                },
                ctx.locale,
            );

            if (error) {
                if (error instanceof ApiUnauthorizedError) {
                    logger.warn(
                        { request_id: requestId, reason: 'email_in_use' },
                        'Sign-up failed',
                    );
                    throw new TRPCError({
                        code: 'CONFLICT',
                        message: t('emailInUse'),
                    });
                }

                logger.error(
                    { request_id: requestId, err: error, reason: 'sign_up_failed' },
                    'Sign-up failed',
                );
                throw new TRPCError({
                    code: 'INTERNAL_SERVER_ERROR',
                    message: t('genericError'),
                });
            }

            if (!isWebAccessToken(data.accessToken)) {
                logger.warn(
                    { request_id: requestId, reason: 'non_web_token' },
                    'Sign-up rejected: token is not patient or counselor',
                );
                throw new TRPCError({
                    code: 'UNAUTHORIZED',
                    message: t('genericError'),
                });
            }

            await setAuthCookies(data);
            return { ok: true };
        }),

    setAccessToken: authenticatedProcedure
        .input(z.object({ token: z.string().min(1) }))
        .mutation(async ({ ctx, input }) => {
            if (!isWebAccessToken(input.token)) {
                logger.warn(
                    {
                        request_id: ctx.headers.get(REQUEST_ID_HEADER) ?? undefined,
                        reason: 'non_web_token',
                    },
                    'Set access token rejected: token is not patient or counselor',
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
