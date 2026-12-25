import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import type { RequestUserObject } from '../auth/dto/auth.dto.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { profilePictureSelect } from '../docuemnts/profile-picture.select.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ProfileFieldsDto } from './dto/profile-fields.dto.js';

const profileSelect = {
    user: {
        select: {
            first_name: true,
            last_name: true,
            email: true,
            phone: true,
            city: true,
            counselors: {
                select: {
                    review_status: true,
                    professional_title: true,
                    price: true,
                    exp_years: true,
                    license_number: true,
                    specialties: {
                        select: { specialty: { select: { name: true } } },
                    },
                },
            },
            documents: profilePictureSelect,
        },
    },
    bio: true,
    gender: true,
    languages: {
        select: { language_id: true },
        orderBy: { language_id: 'asc' },
    },
} satisfies Prisma.profilesSelect;

type ProfileRow = Prisma.profilesGetPayload<{ select: typeof profileSelect }>;

function toProfileDto(row: ProfileRow) {
    const counselor = row.user.counselors;
    return {
        phone: row.user.phone,
        city: row.user.city,
        counselor: counselor && {
            reviewStatus: counselor.review_status,
            professionalTitle: counselor.professional_title,
            price: counselor.price?.toNumber() ?? null,
            expYears: counselor.exp_years,
            licenseNumber: counselor.license_number,
            specialties: counselor.specialties.map(
                (entry) => entry.specialty.name,
            ),
        },
        firstName: row.user.first_name,
        lastName: row.user.last_name,
        email: row.user.email,
        profilePictureId: row.user.documents[0]?.id ?? null,
        bio: row.bio,
        gender: row.gender,
        languageIds: row.languages.map((entry) => entry.language_id),
    };
}

@Injectable()
export class ProfilesService {
    constructor(private readonly prisma: PrismaService) {}

    async getProfile(userId: number) {
        const existing = await this.prisma.profiles.findUnique({
            where: { user_id: userId },
            select: profileSelect,
        });
        if (existing) return toProfileDto(existing);

        try {
            const created = await this.prisma.profiles.upsert({
                where: { user_id: userId },
                create: { user_id: userId },
                update: {},
                select: profileSelect,
            });
            return toProfileDto(created);
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2003'
            ) {
                throw new NotFoundException(ERROR_MESSAGES.PROFILE.NOT_FOUND);
            }
            throw error;
        }
    }

    async saveProfile(
        user: RequestUserObject['user'],
        dto: ProfileFieldsDto,
        mode: 'create' | 'update',
    ) {
        const {
            firstName,
            lastName,
            gender,
            bio,
            city,
            phone,
            professionalTitle,
            price,
            languageIds,
        } = dto;
        const identity =
            firstName !== undefined ||
            lastName !== undefined ||
            gender !== undefined;
        const patient = user.userType === UserType.PATIENT;
        const professional =
            (!patient && city !== undefined) ||
            professionalTitle !== undefined ||
            price !== undefined ||
            languageIds !== undefined;
        if (
            mode === 'update' &&
            !identity &&
            !professional &&
            city === undefined &&
            phone === undefined &&
            bio === undefined
        ) {
            throw new BadRequestException(ERROR_MESSAGES.PROFILE.EMPTY_UPDATE);
        }
        if (phone !== undefined && !patient)
            throw new ForbiddenException(ERROR_MESSAGES.AUTH.FORBIDDEN);
        try {
            const row = await this.prisma.$transaction(async (tx) => {
                // Keep approval from changing between checking permissions and saving.
                let approved = false;
                if (
                    user.userType === UserType.COUNSELOR &&
                    (identity || professional)
                ) {
                    const [counselor] = await tx.$queryRaw<
                        { review_status: string }[]
                    >`
                        SELECT review_status FROM counselors WHERE user_id = ${user.id} FOR UPDATE
                    `;
                    if (!counselor) throw new ForbiddenException();
                    approved = counselor.review_status === 'APPROVED';
                }
                if (approved && identity)
                    throw new ForbiddenException(ERROR_MESSAGES.PROFILE.LOCKED);
                if (!approved && professional)
                    throw new ForbiddenException(
                        ERROR_MESSAGES.PROFILE.APPROVAL_REQUIRED,
                    );

                if (
                    firstName !== undefined ||
                    lastName !== undefined ||
                    city !== undefined ||
                    phone !== undefined
                ) {
                    await tx.users.update({
                        where: { id: user.id },
                        data: {
                            first_name: firstName,
                            last_name: lastName,
                            city,
                            phone,
                        },
                        select: { id: true },
                    });
                }
                if (professionalTitle !== undefined || price !== undefined) {
                    await tx.counselors.update({
                        where: { user_id: user.id },
                        data: { professional_title: professionalTitle, price },
                        select: { id: true },
                    });
                }
                const createMany = languageIds && {
                    data: languageIds.map((language_id) => ({ language_id })),
                };
                if (mode === 'create') {
                    return tx.profiles.create({
                        data: {
                            user_id: user.id,
                            bio,
                            gender,
                            languages: createMany && { createMany },
                        },
                        select: profileSelect,
                    });
                }
                return tx.profiles.upsert({
                    where: { user_id: user.id },
                    create: {
                        user_id: user.id,
                        bio,
                        gender,
                        languages: createMany && { createMany },
                    },
                    update: {
                        bio,
                        gender,
                        languages: createMany && { deleteMany: {}, createMany },
                    },
                    select: profileSelect,
                });
            });
            return toProfileDto(row);
        } catch (error) {
            if (!(error instanceof Prisma.PrismaClientKnownRequestError))
                throw error;
            if (error.code === 'P2002')
                throw new ConflictException(ERROR_MESSAGES.PROFILE.EXISTS);
            if (error.code === 'P2003' && languageIds)
                throw new BadRequestException(
                    ERROR_MESSAGES.PROFILE.UNKNOWN_LANGUAGE,
                );
            if (error.code === 'P2003' || error.code === 'P2025') {
                throw new NotFoundException(ERROR_MESSAGES.PROFILE.NOT_FOUND);
            }
            throw error;
        }
    }
}
