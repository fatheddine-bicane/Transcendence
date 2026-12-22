import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { TransformValidationPipe } from '../../common/pipes/strict-validation.pipe.js';
import { ProfileFieldsDto } from './profile-fields.dto.js';

function validate(body: unknown) {
    return TransformValidationPipe.transform(body, {
        type: 'body',
        metatype: ProfileFieldsDto,
    });
}

describe('ProfileFieldsDto', () => {
    it('trims text and accepts explicit clearing of optional profile fields', async () => {
        await expect(
            validate({ firstName: ' Ada ', bio: ' Hello ', gender: 'OTHER' }),
        ).resolves.toMatchObject({
            firstName: 'Ada',
            bio: 'Hello',
            gender: 'OTHER',
        });
        await expect(
            validate({ bio: null, gender: null }),
        ).resolves.toMatchObject({
            bio: null,
            gender: null,
        });
    });

    it.each([
        { firstName: null },
        { lastName: '  ' },
        { firstName: 'a'.repeat(151) },
        { gender: 'invalid' },
        { bio: 'a'.repeat(2001) },
        { bio: 'text\0' },
        { userId: 2 },
        { roleId: 1 },
        { email: 'other@example.com' },
        { languageIds: [] },
        { languageIds: [1, 1] },
        { price: null },
        { price: 0 },
        { professionalTitle: null },
        { professionalTitle: '  ' },
        { licenseNumber: 'ABC' },
        { city: null },
        { city: '  ' },
        { city: 'A'.repeat(151) },
        { professionalTitle: 'A'.repeat(151) },
        { city: 'A\0' },
        { professionalTitle: 'A\0' },
        { expYears: 5 },
        { price: 1.345 },
        { specialtyIds: [1] },
        { review_status: 'APPROVED' },
    ])('rejects invalid or protected fields in %o', async (input) => {
        await expect(validate(input)).rejects.toBeInstanceOf(
            BadRequestException,
        );
    });
});
