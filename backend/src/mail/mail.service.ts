import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { confirmEmailContent, passwordResetContent } from './mail.messages.js';
import type { SupportedLanguage } from '../auth/utils/locale.js';
import type {
    ConfirmEmailParams,
    InviteEmailParams,
    PasswordResetEmailParams,
    WebMailLinkPath,
} from './mail.types.js';

@Injectable()
export class MailService {
    private readonly logger = new Logger(MailService.name);
    private readonly transporter: Transporter;
    private readonly from: string;
    private readonly internalPortalUrl: string;
    private readonly webAppUrl: string;

    constructor(private readonly config: ConfigService) {
        const host = this.config.get<string>('SMTP_HOST') ?? 'localhost';
        const port = Number(this.config.get<string>('SMTP_PORT') ?? 1025);
        this.from =
            this.config.get<string>('MAIL_FROM') ?? 'noreply@nafscare.casa';
        this.internalPortalUrl =
            this.config.get<string>('INTERNAL_APP_URL') ??
            'http://localhost:3002';
        this.webAppUrl =
            this.config.get<string>('WEB_APP_URL') ?? 'http://localhost:3001';

        this.transporter = nodemailer.createTransport({
            host,
            port,
            secure: this.config.get<string>('NODE_ENV') === 'production',
        });
    }

    async sendInviteEmail(params: InviteEmailParams): Promise<void> {
        const { to, firstName, temporaryPassword } = params;
        const subject = 'Your Nafs internal portal invitation';
        const text = [
            `Hi ${firstName},`,
            '',
            'You have been invited to the Nafs internal portal.',
            `Sign in here: ${this.internalPortalUrl}`,
            `Temporary password: ${temporaryPassword}`,
            '',
            'Sign in with this password, then set a new password before continuing.',
        ].join('\n');

        try {
            await this.transporter.sendMail({
                from: this.from,
                to,
                subject,
                text,
            });
            this.logger.debug({ to }, 'Invite email sent');
        } catch (error) {
            this.logger.error(
                { err: error, to },
                'Failed to send invite email',
            );
            throw error;
        }
    }

    buildWebMailLink(
        locale: SupportedLanguage,
        path: WebMailLinkPath,
        token: string,
    ): string {
        const base = this.webAppUrl.replace(/\/$/, '');
        const url = new URL(`${base}/${locale}/${path}`);
        url.searchParams.set('token', token);
        return url.toString();
    }

    async sendConfirmEmail(params: ConfirmEmailParams): Promise<void> {
        const { to, firstName, confirmUrl, locale } = params;
        const { subject, text } = confirmEmailContent(
            locale,
            firstName,
            confirmUrl,
        );

        try {
            await this.transporter.sendMail({
                from: this.from,
                to,
                subject,
                text,
            });
            this.logger.debug({ to, locale }, 'Confirm email sent');
        } catch (error) {
            this.logger.error(
                { err: error, to, locale },
                'Failed to send confirm email',
            );
            throw error;
        }
    }

    async sendPasswordResetEmail(
        params: PasswordResetEmailParams,
    ): Promise<void> {
        const { to, firstName, resetUrl, locale } = params;
        const { subject, text } = passwordResetContent(
            locale,
            firstName,
            resetUrl,
        );

        try {
            await this.transporter.sendMail({
                from: this.from,
                to,
                subject,
                text,
            });
            this.logger.debug({ to, locale }, 'Password reset email sent');
        } catch (error) {
            this.logger.error(
                { err: error, to, locale },
                'Failed to send password reset email',
            );
            throw error;
        }
    }
}
