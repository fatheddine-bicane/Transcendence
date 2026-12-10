import { Injectable, Logger } from '@nestjs/common';
import { RolesService } from '../../roles/roles.service.js';
import type { UserRole } from '../../roles/roles.types.js';
import { RedisService } from '../../redis/redis.service.js';
import {
    rolesCacheRoleUsersKey,
    rolesCacheUserKey,
} from './roles-cache.types.js';

@Injectable()
export class RolesCacheService {
    private readonly logger = new Logger(RolesCacheService.name);

    constructor(
        private readonly roles: RolesService,
        private readonly redis: RedisService,
    ) {}

    async getUserRole(userId: number): Promise<UserRole> {
        const cacheKey = rolesCacheUserKey(userId);

        try {
            const cached = await this.redis.getJson<UserRole>(cacheKey);
            if (cached) {
                return cached;
            }
        } catch (error) {
            this.logger.warn(
                { err: error, userId },
                'Roles cache get failed; falling back to DB',
            );
        }

        const userRole = await this.roles.getUserRole(userId);

        try {
            await this.redis.setJson(cacheKey, userRole);
            if (userRole.roleId != null) {
                await this.redis.sadd(
                    rolesCacheRoleUsersKey(userRole.roleId),
                    String(userId),
                );
            }
        } catch (error) {
            this.logger.warn(
                { err: error, userId },
                'Roles cache set failed; continuing with DB result',
            );
        }

        return userRole;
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

    async invalidateRole(roleId: number) {
        const roleUsersKey = rolesCacheRoleUsersKey(roleId);
        let userIds: number[] | undefined;
        let userKeys: string[] | undefined;

        try {
            const roleMembers = await this.redis.smembers(roleUsersKey);
            if (roleMembers.length > 0) {
                userIds = roleMembers.map(Number);
            } else {
                userIds = await this.roles.listUserIdsByRole(roleId);
            }

            userKeys = userIds.map(rolesCacheUserKey);
            await this.redis.del(...userKeys, roleUsersKey);
        } catch (error) {
            this.logger.warn(
                { err: error, roleId },
                'Roles cache invalidate role failed',
            );
            try {
                userIds ??= await this.roles.listUserIdsByRole(roleId);
                userKeys ??= userIds.map(rolesCacheUserKey);
                await this.redis.del(...userKeys, roleUsersKey);
            } catch (fallbackError) {
                this.logger.warn(
                    { err: fallbackError, roleId },
                    'Roles cache role invalidation DB fallback failed',
                );
            }
        }
    }
}
