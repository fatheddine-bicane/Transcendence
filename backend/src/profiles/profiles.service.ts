import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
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
    return {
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
        const row = await this.prisma.profiles.findUnique({
            where: { user_id: userId },
            select: profileSelect,
        });
        if (!row) throw new NotFoundException(ERROR_MESSAGES.PROFILE.NOT_FOUND);
        return toProfileDto(row);
    }

    async createProfile(userId: number, dto: ProfileFieldsDto) {
        const { firstName, lastName, bio, gender } = dto;
        try {
            const row = await this.prisma.$transaction(async (tx) => {
                if (firstName !== undefined || lastName !== undefined) {
                    await tx.users.update({
                        where: { id: userId },
                        data: { first_name: firstName, last_name: lastName },
                        select: { id: true },
                    });
                }
                return tx.profiles.create({
                    data: { user_id: userId, bio, gender },
                    select: profileSelect,
                });
            });
            return toProfileDto(row);
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError) {
                if (error.code === 'P2002') {
                    throw new ConflictException(ERROR_MESSAGES.PROFILE.EXISTS);
                }
                if (error.code === 'P2003' || error.code === 'P2025') {
                    throw new NotFoundException(ERROR_MESSAGES.USER.NOT_FOUND);
                }
            }
            throw error;
        }
    }

    async updateProfile(userId: number, dto: ProfileFieldsDto) {
        const { firstName, lastName, bio, gender } = dto;
        const rename = firstName !== undefined || lastName !== undefined;
        if (!rename && bio === undefined && gender === undefined) {
            throw new BadRequestException(ERROR_MESSAGES.PROFILE.EMPTY_UPDATE);
        }

        try {
            const row = await this.prisma.profiles.update({
                where: { user_id: userId },
                data: {
                    bio,
                    gender,
                    user: rename
                        ? {
                              update: {
                                  first_name: firstName,
                                  last_name: lastName,
                              },
                          }
                        : undefined,
                },
                select: profileSelect,
            });
            return toProfileDto(row);
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2025'
            ) {
                throw new NotFoundException(ERROR_MESSAGES.PROFILE.NOT_FOUND);
            }
            throw error;
        }
    }
}
