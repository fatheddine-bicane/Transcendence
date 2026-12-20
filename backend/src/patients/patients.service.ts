import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpsertPreferencesDto } from './dto/upsert-preferences.dto.js';
import type { PatientPreferencesDto } from './patients.types.js';

@Injectable()
export class PatientsService {
    constructor(private readonly prisma: PrismaService) {}

    async getPreferences(userId: number): Promise<PatientPreferencesDto> {
        const patient = await this.prisma.patients.findUnique({
            where: { user_id: userId },
            include: {
                users: {
                    include: {
                        profile: {
                            include: {
                                languages: true,
                            },
                        },
                    },
                },
                preferences: {
                    orderBy: { created_at: 'desc' },
                    take: 1,
                    include: { primary_concern: true },
                },
            },
        });

        if (!patient) {
            throw new NotFoundException(ERROR_MESSAGES.PATIENT.NOT_FOUND);
        }

        const pref = patient.preferences[0] ?? null;
        const languageIds =
            patient.users.profile?.languages.map((l) => l.language_id) ?? [];

        return {
            primaryConcernId: pref?.primary_concern_id ?? null,
            preferredGender: pref?.preferred_gender ?? null,
            maxBudget:
                pref?.max_budget != null ? Number(pref.max_budget) : null,
            languageIds,
            primaryConcernName: pref?.primary_concern.name ?? null,
        };
    }

    async upsertPreferences(
        userId: number,
        dto: UpsertPreferencesDto,
    ): Promise<PatientPreferencesDto> {
        const patient = await this.prisma.patients.findUnique({
            where: { user_id: userId },
            select: { id: true },
        });

        if (!patient) {
            throw new NotFoundException(ERROR_MESSAGES.PATIENT.NOT_FOUND);
        }

        const specialty = await this.prisma.specialties.findUnique({
            where: { id: dto.primaryConcernId },
            select: { id: true },
        });
        if (!specialty) {
            throw new BadRequestException(
                ERROR_MESSAGES.PATIENT.UNKNOWN_SPECIALTY,
            );
        }

        if (dto.languageIds.length > 0) {
            const languages = await this.prisma.languages.findMany({
                where: { id: { in: dto.languageIds } },
                select: { id: true },
            });
            if (languages.length !== dto.languageIds.length) {
                throw new BadRequestException(
                    ERROR_MESSAGES.PATIENT.UNKNOWN_LANGUAGE,
                );
            }
        }

        try {
            await this.prisma.$transaction(async (tx) => {
                const createMany = {
                    data: dto.languageIds.map((language_id) => ({
                        language_id,
                    })),
                };

                await tx.profiles.upsert({
                    where: { user_id: userId },
                    create: {
                        user_id: userId,
                        languages: { createMany },
                    },
                    update: {
                        languages: { deleteMany: {}, createMany },
                    },
                    select: { id: true },
                });

                const existingPref = await tx.patient_preferences.findFirst({
                    where: { patient_id: patient.id },
                    orderBy: { created_at: 'desc' },
                    select: { id: true },
                });

                const prefData = {
                    primary_concern_id: dto.primaryConcernId,
                    preferred_gender: dto.preferredGender ?? null,
                    max_budget:
                        dto.maxBudget === undefined || dto.maxBudget === null
                            ? null
                            : dto.maxBudget,
                };

                if (existingPref) {
                    await tx.patient_preferences.update({
                        where: { id: existingPref.id },
                        data: prefData,
                    });
                } else {
                    await tx.patient_preferences.create({
                        data: {
                            patient_id: patient.id,
                            ...prefData,
                        },
                    });
                }
            });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2003'
            ) {
                throw new BadRequestException(
                    ERROR_MESSAGES.PATIENT.UNKNOWN_SPECIALTY_OR_LANGUAGE,
                );
            }
            throw error;
        }

        return this.getPreferences(userId);
    }
}
