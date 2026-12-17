import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { REDIS_CLIENT } from './redis.constants.js';
import { RedisService } from './redis.service.js';

@Global()
@Module({
    providers: [
        {
            provide: REDIS_CLIENT,
            inject: [ConfigService],
            useFactory: (config: ConfigService) => {
                const logger = new Logger('RedisModule');
                const redisUrl =
                    config.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
                const client = new Redis(redisUrl, {
                    maxRetriesPerRequest: 1,
                });

                client.on('error', (error: Error) => {
                    logger.error({ err: error }, 'Redis client error');
                });

                return client;
            },
        },
        RedisService,
    ],
    exports: [RedisService],
})
export class RedisModule {}
