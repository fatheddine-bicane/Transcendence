import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
    ConflictException,
    ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import type {
    ApplicationChangesDto,
    SubmitCounselorDto,
} from './dto/submit-counselor.dto.js';
import { APPROVAL_DOCUMENT_TYPES } from '../docuemnts/constants/documents.constants.js';
import { Prisma } from '../generated/prisma/client.js';
import {
    counselors_review_status,
    document_status,
} from '../generated/prisma/enums.js';

type SubmissionStatus = 'DRAFT' | 'RESUBMIT';

const USER_SUMMARY = {
    id: true,
    first_name: true,
    last_name: true,
    email: true,
    city: true,
    created_at: true,
} as const;

const COUNSELOR_SUMMARY = {
    id: true,
    user_id: true,
    exp_years: true,
    price: true,
    review_status: true,
    review_feedback: true,
    users: { select: USER_SUMMARY },
} as const;

const APPLICATION_DETAILS = {
    professional_title: true,
    license_number: true,
    other_specialties: true,
    specialties: { select: { specialty_id: true } },
} as const;

const PROFILE_LANGUAGES = {
    profile: { select: { languages: { select: { language_id: true } } } },
} as const;

@Injectable()
export class ApprovedService {
    private readonly logger = new Logger(ApprovedService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly mailService: MailService,
    ) {}

    async getPendingCounselors(
        status: counselors_review_status = counselors_review_status.PENDING,
    ) {
        return this.prisma.counselors.findMany({
            where: { review_status: status },
            select: COUNSELOR_SUMMARY,
            orderBy: { users: { created_at: 'asc' } },
        });
    }

    async getMyReview(userId: number) {
        const application = await this.loadApplication(this.prisma, userId);
        const ready =
            application.profileComplete && application.documentsComplete;
        return {
            ...application,
            canSubmit:
                ready &&
                application.review_status === counselors_review_status.DRAFT,
            canResubmit:
                ready &&
                application.review_status === counselors_review_status.RESUBMIT,
        };
    }

    private async loadApplication(
        db: Prisma.TransactionClient,
        userId: number,
        changes: ApplicationChangesDto = {},
    ) {
        const counselor = await db.counselors.findUnique({
            where: { user_id: userId },
            select: {
                ...APPLICATION_DETAILS,
                exp_years: true,
                price: true,
                review_status: true,
                review_feedback: true,
                users: { select: { city: true, ...PROFILE_LANGUAGES } },
                documents: {
                    where: {
                        document_type: { in: APPROVAL_DOCUMENT_TYPES },
                        status: document_status.UPLOADED,
                    },
                    select: { document_type: true },
                },
            },
        });
        if (!counselor) throw new NotFoundException('Counselor not found');

        const profile = {
            professionalTitle:
                changes.professionalTitle ?? counselor.professional_title,
            licenseNumber: changes.licenseNumber ?? counselor.license_number,
            city: changes.city ?? counselor.users.city,
            specialtyIds:
                changes.specialtyIds ??
                counselor.specialties.map((s) => s.specialty_id),
            otherSpecialties:
                changes.otherSpecialties ?? counselor.other_specialties,
            languageIds:
                changes.languageIds ??
                counselor.users.profile?.languages.map((l) => l.language_id) ??
                [],
            price: changes.price ?? counselor.price?.toNumber() ?? null,
            expYears: changes.expYears ?? counselor.exp_years,
        };
        const required = {
            professionalTitle: profile.professionalTitle?.trim(),
            licenseNumber: profile.licenseNumber?.trim(),
            city: profile.city?.trim(),
            specialtyIds: profile.specialtyIds.length,
            languageIds: profile.languageIds.length,
            price: profile.price !== null && profile.price > 0,
        };
        const missingProfileFields = Object.entries(required)
            .filter(([, value]) => !value)
            .map(([field]) => field);
        const uploaded = new Set(
            counselor.documents.map((doc) => doc.document_type),
        );
        const missingDocuments = APPROVAL_DOCUMENT_TYPES.filter(
            (type) => !uploaded.has(type),
        );
        const profileComplete = missingProfileFields.length === 0;
        const documentsComplete = missingDocuments.length === 0;

        return {
            review_status: counselor.review_status,
            review_feedback: counselor.review_feedback,
            profile,
            profileComplete,
            documentsComplete,
            missingProfileFields,
            missingDocuments,
        };
    }

    async getCounselor(counselorId: number, canReview = false) {
        const counselor = await this.prisma.counselors.findUnique({
            where: { id: counselorId },
            select: canReview
                ? {
                      ...COUNSELOR_SUMMARY,
                      ...APPLICATION_DETAILS,
                      specialties: {
                          select: {
                              specialty_id: true,
                              specialty: { select: { name: true } },
                          },
                      },
                      documents: {
                          where: {
                              document_type: { in: APPROVAL_DOCUMENT_TYPES },
                              status: document_status.UPLOADED,
                          },
                          orderBy: { id: 'desc' },
                          select: {
                              id: true,
                              name: true,
                              document_type: true,
                          },
                      },
                      users: {
                          select: {
                              ...USER_SUMMARY,
                              profile: {
                                  select: {
                                      gender: true,
                                      languages: {
                                          select: {
                                              language_id: true,
                                              language: {
                                                  select: { name: true },
                                              },
                                          },
                                      },
                                  },
                              },
                          },
                      },
                  }
                : COUNSELOR_SUMMARY,
        });
        if (!counselor) throw new NotFoundException('Counselor not found');
        return counselor;
    }

    async reviewCounselor(
        counselorId: number,
        status: counselors_review_status,
        feedback: string,
    ) {
        const trimmedFeedback = feedback.trim();
        const [reviewed] = await this.prisma.counselors.updateManyAndReturn({
            where: {
                id: counselorId,
                review_status: counselors_review_status.PENDING,
            },
            data: {
                review_status: status,
                review_feedback: { push: trimmedFeedback },
            },
            select: { users: { select: { email: true, first_name: true } } },
        });

        if (!reviewed) {
            const counselor = await this.prisma.counselors.findUnique({
                where: { id: counselorId },
                select: { review_status: true },
            });
            if (!counselor) throw new NotFoundException('Counselor not found');
            if (counselor.review_status === counselors_review_status.DRAFT) {
                throw new ConflictException(
                    'Application has not been submitted',
                );
            }
            throw new ConflictException('Counselor has already been reviewed');
        }

        try {
            await this.mailService.sendCounselorReviewEmail({
                to: reviewed.users.email,
                firstName: reviewed.users.first_name,
                status,
                feedback: trimmedFeedback,
            });
        } catch {
            // SMTP errors can contain the recipient address or message content.
            this.logger.warn(
                { counselorId },
                'Failed to send counselor review email',
            );
        }

        return {
            message: 'Counselor reviewed successfully',
            counselorId,
            status,
            feedback: trimmedFeedback,
        };
    }

    submitCounselor(userId: number, body: SubmitCounselorDto) {
        return this.sendForReview(userId, counselors_review_status.DRAFT, body);
    }

    resubmitCounselor(userId: number, body: ApplicationChangesDto) {
        return this.sendForReview(
            userId,
            counselors_review_status.RESUBMIT,
            body,
        );
    }

    private async submitApplication(
        tx: Prisma.TransactionClient,
        userId: number,
        expected: SubmissionStatus,
        changes: ApplicationChangesDto,
    ) {
        const application = await this.loadApplication(tx, userId, changes);
        if (application.review_status === counselors_review_status.REJECTED) {
            throw new ForbiddenException(
                'Rejected counselors cannot submit an application',
            );
        }
        if (application.review_status !== expected) {
            throw new ConflictException(
                expected === counselors_review_status.RESUBMIT
                    ? 'Counselor is not awaiting resubmission'
                    : 'Only a draft application can be submitted',
            );
        }

        const errors: string[] = [];
        if (!application.profileComplete) {
            errors.push(
                `Missing profile fields: ${application.missingProfileFields.join(', ')}`,
            );
        }
        if (!application.documentsComplete) {
            errors.push(
                `Missing documents: ${application.missingDocuments.join(', ')}`,
            );
        }
        if (errors.length) throw new BadRequestException(errors);

        await tx.counselors.update({
            where: { user_id: userId, review_status: expected },
            data: {
                professional_title: changes.professionalTitle,
                license_number: changes.licenseNumber,
                other_specialties: changes.otherSpecialties,
                price: changes.price,
                exp_years: changes.expYears,
                ...(changes.city !== undefined && {
                    users: { update: { city: changes.city } },
                }),
                specialties: changes.specialtyIds && {
                    deleteMany: {},
                    createMany: {
                        data: changes.specialtyIds.map((specialty_id) => ({
                            specialty_id,
                        })),
                    },
                },
                review_status: counselors_review_status.PENDING,
            },
            select: { id: true },
        });
        if (changes.languageIds) {
            const createMany = {
                data: changes.languageIds.map((language_id) => ({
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
        }
    }

    private async sendForReview(
        userId: number,
        expected: SubmissionStatus,
        changes: ApplicationChangesDto,
    ) {
        try {
            await this.prisma.$transaction(
                (tx) => this.submitApplication(tx, userId, expected, changes),
                {
                    isolationLevel:
                        Prisma.TransactionIsolationLevel.Serializable,
                },
            );
        } catch (error) {
            if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
                throw error;
            }
            if (error.code === 'P2003') {
                throw new BadRequestException(
                    'Unknown specialty or language ID',
                );
            }
            if (error.code === 'P2034' || error.code === 'P2025') {
                throw new ConflictException(
                    'Application changed during submission. Refresh and retry.',
                );
            }
            throw error;
        }

        return {
            message:
                expected === counselors_review_status.RESUBMIT
                    ? 'Counselor resubmitted successfully'
                    : 'Counselor submitted successfully',
            status: counselors_review_status.PENDING,
        };
    }
}
