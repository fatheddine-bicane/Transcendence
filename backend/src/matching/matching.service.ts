import { Injectable } from '@nestjs/common';
import { profilePictureSelect } from '../docuemnts/profile-picture.select.js';
import {
    counselors_review_status,
    slot_state,
} from '../generated/prisma/enums.js';
import { MATCH_WEIGHTS } from './matching.constants.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_MATCH_SCORE =
    MATCH_WEIGHTS.PRIMARY_CONCERN +
    MATCH_WEIGHTS.GENDER_MATCH +
    MATCH_WEIGHTS.EXPERIENCE_BONUS +
    MATCH_WEIGHTS.BUDGET;

@Injectable()
export class MatchingService {
    constructor(private readonly prisma: PrismaService) {}

    async getSuggestedCounselors(
        userId: number,
        limit = 5,
        strictConcern = false,
    ) {
        const patient = await this.prisma.patients.findUnique({
            where: { user_id: userId },
            include: {
                users: {
                    include: {
                        profile: {
                            include: {
                                languages: { include: { language: true } },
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

        if (!patient || patient.preferences.length === 0) {
            return {
                counselors: [],
                total: 0,
                matchedFor: null,
            };
        }

        const patientPref = patient.preferences[0];
        const patientLanguages =
            patient.users.profile?.languages.map((l) => l.language.name) ?? [];
        const patientLanguageIds =
            patient.users.profile?.languages.map((l) => l.language_id) ?? [];

        const eligibleCounselors = await this.prisma.counselors.findMany({
            where: {
                review_status: counselors_review_status.APPROVED,
                price: {
                    not: null,
                    ...(patientPref.max_budget
                        ? { lte: patientPref.max_budget }
                        : {}),
                },
                ...(patientLanguageIds.length > 0 && {
                    users: {
                        profile: {
                            languages: {
                                some: {
                                    language_id: { in: patientLanguageIds },
                                },
                            },
                        },
                    },
                }),
            },
            include: {
                users: {
                    select: {
                        first_name: true,
                        last_name: true,
                        documents: profilePictureSelect,
                        profile: {
                            select: {
                                bio: true,
                                gender: true,
                                languages: {
                                    include: { language: true },
                                },
                            },
                        },
                    },
                },
                specialties: {
                    include: { specialty: true },
                },
                _count: {
                    select: {
                        slots: { where: { slot_state: slot_state.LIVE } },
                    },
                },
            },
        });
        const scoredCounselors = eligibleCounselors.map((counselor) => {
            let score = 0;
            const matchReasons: string[] = [];
            const profile = counselor.users.profile;

            const hasPrimaryConcern = counselor.specialties.some(
                (cs) => cs.specialty_id === patientPref.primary_concern_id,
            );
            if (strictConcern && !hasPrimaryConcern) {
                return null;
            }
            if (hasPrimaryConcern) {
                score += MATCH_WEIGHTS.PRIMARY_CONCERN;
                matchReasons.push('Specializes in your primary concern');
            }
            if (
                patientPref.preferred_gender &&
                profile?.gender === patientPref.preferred_gender
            ) {
                score += MATCH_WEIGHTS.GENDER_MATCH;
                matchReasons.push('Matches your gender preference');
            }
            if (counselor.exp_years && counselor.exp_years >= 10) {
                score += MATCH_WEIGHTS.EXPERIENCE_BONUS;
                matchReasons.push('10+ years of experience');
            }
            if (
                patientPref.max_budget &&
                Number(patientPref.max_budget) > 0 &&
                counselor.price
            ) {
                const budgetRatio =
                    Number(counselor.price) / Number(patientPref.max_budget);
                if (budgetRatio <= 0.8) {
                    score += MATCH_WEIGHTS.BUDGET;
                    matchReasons.push('Well within your budget');
                }
            }
            return {
                counselorId: counselor.id,
                firstName: counselor.users.first_name,
                lastName: counselor.users.last_name,
                profilePictureId: counselor.users.documents[0]?.id ?? null,
                bio: profile?.bio ?? null,
                gender: profile?.gender ?? null,
                expYears: counselor.exp_years,
                price: Number(counselor.price),
                specialties: counselor.specialties.map((s) => s.specialty.name),
                languages: profile?.languages.map((l) => l.language.name) ?? [],
                openSlotCount: counselor._count.slots,
                matchScore: score,
                matchPercent: Math.round((score / MAX_MATCH_SCORE) * 100),
                matchReasons,
            };
        });
        const validCounselors = scoredCounselors
            .filter((c) => c !== null)
            .sort((a, b) => {
                if (b.matchScore !== a.matchScore) {
                    return b.matchScore - a.matchScore;
                }
                return (b.expYears ?? 0) - (a.expYears ?? 0);
            });

        return {
            counselors: validCounselors.slice(0, limit),
            total: validCounselors.length,
            matchedFor: {
                concern: patientPref.primary_concern.name,
                languages: patientLanguages,
            },
        };
    }
}
