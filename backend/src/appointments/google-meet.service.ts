import {
    Injectable,
    InternalServerErrorException,
    Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { config } from 'process';

@Injectable()
export class GoogleMeetService {
    private readonly logger = new Logger(GoogleMeetService.name);

    constructor(private readonly config: ConfigService) {}

    async createMeetLink(): Promise<string> {
        const accessToken = await this.getAccessToken();
        const res = await fetch('https://meet.googleapis.com/v2/spaces', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                config: {
                    accessType: 'OPEN',
                },
            }),
        });

        if (!res.ok) {
            const body = await res.text();
            this.logger.error(
                { status: res.status, body },
                'Failed to create Google Meet space',
            );
            throw new InternalServerErrorException(
                ERROR_MESSAGES.SERVER.INTERNAL_ERROR,
            );
        }
        const data = (await res.json()) as { meetingUri?: string };
        if (!data.meetingUri) {
            this.logger.error(
                { data },
                'Google Meet response missing meetingUri',
            );
            throw new InternalServerErrorException(
                ERROR_MESSAGES.SERVER.INTERNAL_ERROR,
            );
        }
        return data.meetingUri;
    }

    private async getAccessToken(): Promise<String> {
        const res = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                client_id: this.config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
                client_secret: this.config.getOrThrow<string>(
                    'GOOGLE_CLIENT_SECRET',
                ),
                refresh_token: this.config.getOrThrow<string>(
                    'GOOGLE_REFRESH_TOKEN',
                ),
                grant_type: 'refresh_token',
            }),
        });
        if (!res.ok) {
            const body = await res.text();
            this.logger.error(
                { status: res.status, body },
                'Failed to refresh Google OAuth access token',
            );
            throw new InternalServerErrorException(
                ERROR_MESSAGES.SERVER.INTERNAL_ERROR,
            );
        }
        const data = (await res.json()) as { access_token?: string };
        if (!data.access_token) {
            this.logger.error(
                { data },
                'Google OAuth response missing access_token',
            );
            throw new InternalServerErrorException(
                ERROR_MESSAGES.SERVER.INTERNAL_ERROR,
            );
        }
        return data.access_token;
    }
}
