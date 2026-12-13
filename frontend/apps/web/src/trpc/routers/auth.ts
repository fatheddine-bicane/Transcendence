import { TRPCError } from '@trpc/server';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { REQUEST_ID_HEADER } from '@repo/logger/schema';
import { logger } from '@/lib/logger.server';
import {
    authSignIn,
    authSignUp,
    authConfirmEmail,
    authForgotPassword,
    authResetPassword,
    authResendConfirmation,
    authMe,
    ApiUnauthorizedError,
    ApiRequestError,
} from '@/lib/api/auth';
import { clearAuthCookies, setAccessTokenCookie, setAuthCookies } from '@repo/api/auth/cookies';
import { createSignInSchema, signInInputSchema } from '@/validation/sign-in';
import { createSignUpSchema, signUpInputSchema } from '@/validation/sign-up';
import {
    createForgotPasswordSchema,
    forgotPasswordInputSchema,
} from '@/validation/forgot-password';
import { createResetPasswordSchema, resetPasswordInputSchema } from '@/validation/reset-password';
import { authenticatedProcedure, baseProcedure, createTRPCRouter } from '@/trpc/init';
import { localizedInput } from '@/trpc/localized-input';
import { mapApiError } from '@/trpc/map-api-error';

export const authRouter = createTRPCRouter({
    me: authenticatedProcedure.query(async ({ ctx }) => {
        const { data, error } = await authMe(ctx.accessToken);
        if (error) {
            mapApiError(error);
        }
        return data;
    }),

    signIn: baseProcedure
        .use(localizedInput(createSignInSchema))
        .input(signInInputSchema)
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await authSignIn(input.email, input.password);

            if (!error) {
                await setAuthCookies(data);
                return { ok: true };
            }

            const t = await getTranslations({
                locale: ctx.locale,
                namespace: 'signInPage',
            });

            const requestId = ctx.headers.get(REQUEST_ID_HEADER) ?? undefined;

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
        }),

    signUp: baseProcedure
        .use(localizedInput(createSignUpSchema))
        .input(signUpInputSchema)
        .mutation(async ({ ctx, input }) => {
            const { data, error } = await authSignUp({
                userType: input.userType,
                firstName: input.firstName,
                lastName: input.lastName,
                email: input.email,
                password: input.password,
                locale: ctx.locale,
            });

            if (!error) {
                await setAuthCookies(data);
                return { ok: true as const };
            }

            const t = await getTranslations({
                locale: ctx.locale,
                namespace: 'signUpPage',
            });
            const requestId = ctx.headers.get(REQUEST_ID_HEADER) ?? undefined;

            if (
                error instanceof ApiUnauthorizedError ||
                (error instanceof ApiRequestError && error.status === 409)
            ) {
                logger.warn({ request_id: requestId, reason: 'email_in_use' }, 'Sign-up failed');
                throw new TRPCError({
                    code: 'CONFLICT',
                    message: t('emailInUse'),
                });
            }

            logger.error(
                { request_id: requestId, err: error, reason: 'sign_up_failed' },
                'Sign-up failed',
            );
            mapApiError(error, t('genericError'));
        }),

    confirmEmail: baseProcedure
        .input(z.object({ token: z.string().min(1) }))
        .mutation(async ({ ctx, input }) => {
            const { error } = await authConfirmEmail(input.token);
            if (error) {
                const t = await getTranslations({
                    locale: ctx.locale,
                    namespace: 'confirmEmailPage',
                });
                mapApiError(error, t('genericError'));
            }
            return { ok: true as const };
        }),

    forgotPassword: baseProcedure
        .use(localizedInput(createForgotPasswordSchema))
        .input(forgotPasswordInputSchema)
        .mutation(async ({ ctx, input }) => {
            const { error } = await authForgotPassword(input.email, ctx.locale);
            if (error) {
                const t = await getTranslations({
                    locale: ctx.locale,
                    namespace: 'forgotPasswordPage',
                });
                mapApiError(error, t('genericError'));
            }
            return { ok: true as const };
        }),

    resetPassword: baseProcedure
        .use(localizedInput(createResetPasswordSchema))
        .input(resetPasswordInputSchema)
        .mutation(async ({ ctx, input }) => {
            const { error } = await authResetPassword(input.token, input.newPassword);
            if (error) {
                const t = await getTranslations({
                    locale: ctx.locale,
                    namespace: 'resetPasswordPage',
                });
                mapApiError(error, t('genericError'));
            }
            return { ok: true as const };
        }),

    resendConfirmation: authenticatedProcedure.mutation(async ({ ctx }) => {
        const { error } = await authResendConfirmation(ctx.accessToken, ctx.locale);
        if (error) {
            const t = await getTranslations({
                locale: ctx.locale,
                namespace: 'verifyEmailPage',
            });
            mapApiError(error, t('genericError'));
        }
        return { ok: true as const };
    }),

    setAccessToken: authenticatedProcedure
        .input(z.object({ token: z.string().min(1) }))
        .mutation(async ({ input }) => {
            await setAccessTokenCookie(input.token);
            return { ok: true as const };
        }),

    signOut: baseProcedure.mutation(async () => {
        await clearAuthCookies();
        return { ok: true as const };
    }),
});
