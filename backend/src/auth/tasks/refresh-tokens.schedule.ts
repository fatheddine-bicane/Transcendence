import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class RefreshTokenSchedule {
    private readonly logger = new Logger(RefreshTokenSchedule.name);

    constructor(private readonly prisma: PrismaService) {}

    @Cron(CronExpression.EVERY_DAY_AT_1AM)
    async cleanExpiredRefreshTokens() {
        const curentTime = new Date();

        const result = await this.prisma.refresh_tokens.deleteMany({
            where: { expires_at: { lt: curentTime } },
        });

        this.logger.log(
            { deleted_tokens: result.count },
            'Cleaned expired refresh tokens',
        );
    }
}
