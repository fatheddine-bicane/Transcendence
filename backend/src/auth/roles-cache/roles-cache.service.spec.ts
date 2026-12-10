import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RolesService } from '../../roles/roles.service.js';
import { RedisService } from '../../redis/redis.service.js';
import { RolesCacheService } from './roles-cache.service.js';
import {
    rolesCacheRoleUsersKey,
    rolesCacheUserKey,
} from './roles-cache.types.js';

describe('RolesCacheService', () => {
    let service: RolesCacheService;
    let roles: RolesService;
    let redis: RedisService;

    const userRole = {
        role: 'staff',
        roleId: 3,
        permissions: ['users:read'],
    };

    beforeEach(() => {
        roles = {
            getUserRole: vi.fn().mockResolvedValue(userRole),
            listUserIdsByRole: vi.fn().mockResolvedValue([1, 2]),
        } as unknown as RolesService;
        redis = {
            getJson: vi.fn(),
            setJson: vi.fn(),
            del: vi.fn(),
            sadd: vi.fn(),
            srem: vi.fn(),
            smembers: vi.fn(),
        } as unknown as RedisService;
        service = new RolesCacheService(roles, redis);
    });

    it('returns cached role without hitting RolesService', async () => {
        vi.mocked(redis.getJson).mockResolvedValue(userRole);

        await expect(service.getUserRole(10)).resolves.toEqual(userRole);
        expect(redis.getJson).toHaveBeenCalledWith(rolesCacheUserKey(10));
        expect(roles.getUserRole).not.toHaveBeenCalled();
    });

    it('loads from RolesService on miss and populates cache + index', async () => {
        vi.mocked(redis.getJson).mockResolvedValue(null);

        await expect(service.getUserRole(10)).resolves.toEqual(userRole);
        expect(roles.getUserRole).toHaveBeenCalledWith(10);
        expect(redis.setJson).toHaveBeenCalledWith(
            rolesCacheUserKey(10),
            userRole,
        );
        expect(redis.sadd).toHaveBeenCalledWith(
            rolesCacheRoleUsersKey(3),
            '10',
        );
    });

    it('falls back to RolesService when redis get fails', async () => {
        vi.mocked(redis.getJson).mockRejectedValue(new Error('redis down'));

        await expect(service.getUserRole(10)).resolves.toEqual(userRole);
        expect(roles.getUserRole).toHaveBeenCalledWith(10);
    });

    it('invalidates user cache and optional role index member', async () => {
        await service.invalidateUser(10, 3);

        expect(redis.del).toHaveBeenCalledWith(rolesCacheUserKey(10));
        expect(redis.srem).toHaveBeenCalledWith(
            rolesCacheRoleUsersKey(3),
            '10',
        );
    });

    it('invalidates all users for a role using redis members', async () => {
        vi.mocked(redis.smembers).mockResolvedValue(['1', '2']);

        await service.invalidateRole(3);

        expect(roles.listUserIdsByRole).not.toHaveBeenCalled();
        expect(redis.del).toHaveBeenCalledWith(
            rolesCacheUserKey(1),
            rolesCacheUserKey(2),
            rolesCacheRoleUsersKey(3),
        );
    });
});
