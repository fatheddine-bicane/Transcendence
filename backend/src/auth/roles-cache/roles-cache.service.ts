import { Injectable, Logger } from '@nestjs/common';
import type { UserRole } from '../../roles/roles.types.js';
import { RedisService } from '../../redis/redis.service.js';
import {
    rolesCacheRoleUsersKey,
    rolesCacheUserKey,
} from './roles-cache.types.js';

@Injectable()
export class RolesCacheService {
    private readonly logger = new Logger(RolesCacheService.name);

    constructor(private readonly redis: RedisService) {}

    async getUserRole(userId: number): Promise<UserRole | null> {
        try {
            return await this.redis.getJson<UserRole>(
                rolesCacheUserKey(userId),
            );
        } catch (error) {
            this.logger.warn({ err: error, userId }, 'Roles cache get failed');
            return null;
        }
    }

    async setUserRole(userId: number, userRole: UserRole): Promise<void> {
        try {
            await this.redis.setJson(rolesCacheUserKey(userId), userRole);
            if (userRole.roleId != null) {
                await this.redis.sadd(
                    rolesCacheRoleUsersKey(userRole.roleId),
                    String(userId),
                );
            }
        } catch (error) {
            this.logger.warn({ err: error, userId }, 'Roles cache set failed');
        }
    }

    async invalidateUser(userId: number, previousRoleId?: number | null) {
        try {
            await this.redis.del(rolesCacheUserKey(userId));
            if (previousRoleId != null) {
                await this.redis.srem(
                    rolesCacheRoleUsersKey(previousRoleId),
                    String(userId),
                );
            }
        } catch (error) {
            this.logger.warn(
                { err: error, userId },
                'Roles cache invalidate user failed',
            );
        }
    }

    /** Returns cached reverse-index members, or `null` if Redis fails. */
    async listCachedRoleUserIds(roleId: number): Promise<number[] | null> {
        try {
            const members = await this.redis.smembers(
                rolesCacheRoleUsersKey(roleId),
            );
            return members.map(Number);
        } catch (error) {
            this.logger.warn(
                { err: error, roleId },
                'Roles cache role members read failed',
            );
            return null;
        }
    }

    async invalidateRole(roleId: number, userIds: number[]) {
        const roleUsersKey = rolesCacheRoleUsersKey(roleId);
        const userKeys = userIds.map(rolesCacheUserKey);
        try {
            await this.redis.del(...userKeys, roleUsersKey);
        } catch (error) {
            this.logger.warn(
                { err: error, roleId },
                'Roles cache invalidate role failed',
            );
        }
    }
}
