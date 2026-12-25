import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type {
    AppointmentStartedEmailParams,
    CounselorReviewEmailParams,
    InviteEmailParams,
} from './mail.types.js';

@Injectable()
export class MailService {
    private readonly logger = new Logger(MailService.name);
    private readonly transporter: Transporter;
    private readonly from: string;
    private readonly portalUrl: string;
    private readonly webUrl: string;

    constructor(private readonly config: ConfigService) {
        const host = this.config.get<string>('SMTP_HOST') ?? 'localhost';
        const port = Number(this.config.get<string>('SMTP_PORT') ?? 1025);
        const user = this.config.get<string>('SMTP_USER');
        const pass = this.config.get<string>('SMTP_PASS');
        this.from =
            this.config.get<string>('MAIL_FROM') ?? 'noreply@nafscare.casa';
        this.portalUrl =
            this.config.get<string>('INTERNAL_APP_URL') ??
            'http://localhost:3002';

        const firstCorsOrigin = this.config
            .get<string>('CORS_ORIGINS')
            ?.split(',')[0]
            ?.trim();
        this.webUrl = (firstCorsOrigin || 'http://localhost:3001').replace(
            /\/$/,
            '',
        );

        this.transporter = nodemailer.createTransport({
            host,
            port,
            secure: port === 465,
            ...(user && pass ? { auth: { user, pass } } : {}),
        });
    }

    async sendInviteEmail(params: InviteEmailParams): Promise<void> {
        const { to, firstName, temporaryPassword } = params;
        const subject = 'Your Nafs internal portal invitation';
        const text = [
            `Hi ${firstName},`,
            '',
            'You have been invited to the Nafs internal portal.',
            `Sign in here: ${this.portalUrl}`,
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

    async sendCounselorReviewEmail({
        to,
        firstName,
        status,
        feedback,
    }: CounselorReviewEmailParams): Promise<void> {
        const outcome =
            status === 'RESUBMIT' ? 'changes requested' : status.toLowerCase();

        await this.transporter.sendMail({
            from: this.from,
            to,
            subject: 'Your Nafs counselor application review',
            text: [
                `Hi ${firstName},`,
                '',
                `Your counselor application has been reviewed. Decision: ${outcome}.`,
                '',
                'Reviewer feedback:',
                feedback,
            ].join('\n'),
        });
    }

    async sendAppointmentStartedEmail(
        params: AppointmentStartedEmailParams,
    ): Promise<void> {
        const {
            to,
            recipientName,
            otherPartyName,
            startTime,
            endTime,
            appointmentId,
        } = params;
        const roomUrl = `${this.webUrl}/dashboard/appointments/${appointmentId}`;
        const subject = 'Your Nafs appointment has started';

        const text = [
            `Hi ${recipientName},`,
            '',
            `Your appointment with ${otherPartyName} has started.`,
            `Time: ${startTime.toISOString()} - ${endTime.toISOString()}`,
            `Join the session room: ${roomUrl}`,
            '',
            'If you did not expect this email, please ignore it.',
        ].join('\n');
        try {
            await this.transporter.sendMail({
                from: this.from,
                to,
                subject,
                text,
            });
            this.logger.debug({ to }, 'Appointment started email sent');
        } catch (error) {
            this.logger.error(
                { err: error, to },
                'Failed to send appointment started email',
            );
            throw error;
        }
    }
}
