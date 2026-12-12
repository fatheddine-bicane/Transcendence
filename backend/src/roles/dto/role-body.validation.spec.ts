import { BadRequestException } from '@nestjs/common';
import type { ArgumentMetadata } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { TransformValidationPipe } from '../../common/pipes/strict-validation.pipe.js';
import { CreateRoleDto } from './create-role.dto.js';
import { UpdateRoleDto } from './update-role.dto.js';

const createMeta: ArgumentMetadata = {
    type: 'body',
    metatype: CreateRoleDto,
};

const updateMeta: ArgumentMetadata = {
    type: 'body',
    metatype: UpdateRoleDto,
};

describe('role body validation', () => {
    it('trims name, description, and permission keys', async () => {
        const dto = await TransformValidationPipe.transform(
            {
                name: '  ops-lead  ',
                description: '  leads ops  ',
                permissionKeys: [' users:read '],
            },
            createMeta,
        );

        expect(dto).toMatchObject({
            name: 'ops-lead',
            description: 'leads ops',
            permissionKeys: ['users:read'],
        });
    });

    it('treats a blank description as omitted', async () => {
        const dto = await TransformValidationPipe.transform(
            {
                name: 'ops-lead',
                description: '   ',
                permissionKeys: [],
            },
            createMeta,
        );

        expect(dto.name).toBe('ops-lead');
        expect(dto.description).toBeUndefined();
    });

    it('rejects a blank name', async () => {
        await expect(
            TransformValidationPipe.transform(
                { name: '   ', permissionKeys: [] },
                createMeta,
            ),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a blank permission key and duplicate keys after trim', async () => {
        await expect(
            TransformValidationPipe.transform(
                { name: 'ops-lead', permissionKeys: ['   '] },
                createMeta,
            ),
        ).rejects.toBeInstanceOf(BadRequestException);

        await expect(
            TransformValidationPipe.transform(
                {
                    name: 'ops-lead',
                    permissionKeys: ['users:read', ' users:read '],
                },
                createMeta,
            ),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects unexpected fields', async () => {
        await expect(
            TransformValidationPipe.transform(
                { name: 'ops-lead', permissionKeys: [], isSystem: true },
                createMeta,
            ),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('trims an optional update and rejects a blank name', async () => {
        const dto = await TransformValidationPipe.transform(
            { name: '  custom  ', description: '   ' },
            updateMeta,
        );

        expect(dto.name).toBe('custom');
        expect(dto.description).toBeUndefined();
        expect(dto.permissionKeys).toBeUndefined();

        await expect(
            TransformValidationPipe.transform({ name: '   ' }, updateMeta),
        ).rejects.toBeInstanceOf(BadRequestException);
    });
});
