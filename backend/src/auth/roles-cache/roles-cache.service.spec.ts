import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RedisService } from '../../redis/redis.service.js';
import { RolesCacheService } from './roles-cache.service.js';
import {
    rolesCacheRoleUsersKey,
    rolesCacheUserKey,
} from './roles-cache.types.js';

describe('RolesCacheService', () => {
    let service: RolesCacheService;
    let redis: RedisService;

    const userRole = {
        role: 'staff',
        roleId: 3,
        permissions: ['users:read'],
    };

    beforeEach(() => {
        redis = {
            getJson: vi.fn(),
            setJson: vi.fn(),
            del: vi.fn(),
            sadd: vi.fn(),
            srem: vi.fn(),
            smembers: vi.fn(),
        } as unknown as RedisService;
        service = new RolesCacheService(redis);
    });

    it('returns cached role payload', async () => {
        vi.mocked(redis.getJson).mockResolvedValue(userRole);

        await expect(service.getUserRole(10)).resolves.toEqual(userRole);
        expect(redis.getJson).toHaveBeenCalledWith(rolesCacheUserKey(10));
    });

    it('returns null when redis get fails', async () => {
        vi.mocked(redis.getJson).mockRejectedValue(new Error('redis down'));

        await expect(service.getUserRole(10)).resolves.toBeNull();
    });

    it('writes user payload and role index membership', async () => {
        await service.setUserRole(10, userRole);

        expect(redis.setJson).toHaveBeenCalledWith(
            rolesCacheUserKey(10),
            userRole,
        );
        expect(redis.sadd).toHaveBeenCalledWith(
            rolesCacheRoleUsersKey(3),
            '10',
        );
    });

    it('invalidates user cache and optional role index member', async () => {
        await service.invalidateUser(10, 3);

        expect(redis.del).toHaveBeenCalledWith(rolesCacheUserKey(10));
        expect(redis.srem).toHaveBeenCalledWith(
            rolesCacheRoleUsersKey(3),
            '10',
        );
    });

    it('lists cached role members', async () => {
        vi.mocked(redis.smembers).mockResolvedValue(['1', '2']);

        await expect(service.listCachedRoleUserIds(3)).resolves.toEqual([1, 2]);
    });

    it('invalidates role cache keys for provided user ids', async () => {
        await service.invalidateRole(3, [1, 2]);

        expect(redis.del).toHaveBeenCalledWith(
            rolesCacheUserKey(1),
            rolesCacheUserKey(2),
            rolesCacheRoleUsersKey(3),
        );
    });
});
