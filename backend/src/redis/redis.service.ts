import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import { DEFAULT_REDIS_TTL_SECONDS, REDIS_CLIENT } from './redis.constants.js';

@Injectable()
export class RedisService implements OnModuleDestroy {
    private readonly logger = new Logger(RedisService.name);

    constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {}

    async getJson<T>(key: string): Promise<T | null> {
        const raw = await this.client.get(key);
        if (raw == null) {
            this.logger.debug({ key }, 'Redis get miss');
            return null;
        }
        this.logger.debug({ key }, 'Redis get hit');
        return JSON.parse(raw) as T;
    }

    async setJson(
        key: string,
        value: unknown,
        ttlSeconds: number = DEFAULT_REDIS_TTL_SECONDS,
    ): Promise<void> {
        await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
        this.logger.debug({ key, ttlSeconds }, 'Redis set');
    }

    async del(...keys: string[]): Promise<void> {
        if (keys.length === 0) {
            return;
        }
        await this.client.del(...keys);
        this.logger.debug({ keys, count: keys.length }, 'Redis del');
    }

    async sadd(key: string, member: string): Promise<void> {
        await this.client.sadd(key, member);
        this.logger.debug({ key, member }, 'Redis sadd');
    }

    async srem(key: string, member: string): Promise<void> {
        await this.client.srem(key, member);
        this.logger.debug({ key, member }, 'Redis srem');
    }

    async smembers(key: string): Promise<string[]> {
        const members = await this.client.smembers(key);
        this.logger.debug({ key, count: members.length }, 'Redis smembers');
        return members;
    }

    async quit(): Promise<void> {
        try {
            await this.client.quit();
            this.logger.debug('Redis quit');
        } catch (error) {
            this.logger.warn({ err: error }, 'Redis quit failed');
        }
    }

    async onModuleDestroy() {
        await this.quit();
    }
}
