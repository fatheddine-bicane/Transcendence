import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import {
    counselors_review_status,
    slot_state,
} from '../generated/prisma/enums.js';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { profilePictureSelect } from '../docuemnts/profile-picture.select.js';
import { resolvePagination } from '../common/pagination/resolve-pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ListCounselorsQueryDto } from './dto/list-counselors-query.dto.js';
import { CounselorSortBy, SortOrder } from './enums/counselor-sort.enum.js';
import type {
    CounselorDetailsDto,
    CounselorDto,
    GetCounselorResult,
    ListCounselorsResult,
} from './counselors.types.js';

const counselorListSelect = {
    id: true,
    exp_years: true,
    price: true,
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
                        select: { language: { select: { name: true } } },
                    },
                },
            },
        },
    },
    specialties: {
        select: { specialty: { select: { name: true } } },
    },
    _count: {
        select: {
            slots: { where: { slot_state: slot_state.LIVE } },
        },
    },
} satisfies Prisma.counselorsSelect;

const counselorDetailsSelect = {
    ...counselorListSelect,
    users: {
        select: { ...counselorListSelect.users.select, city: true },
    },
    professional_title: true,
} satisfies Prisma.counselorsSelect;

type CounselorListRow = Prisma.counselorsGetPayload<{
    select: typeof counselorListSelect;
}>;

type CounselorDetailsRow = Prisma.counselorsGetPayload<{
    select: typeof counselorDetailsSelect;
}>;

@Injectable()
export class CounselorsService {
    constructor(private prisma: PrismaService) {}

    async listCounselors(query: ListCounselorsQueryDto = {}) {
        const where = this.buildListWhere(query);
        const total = await this.prisma.counselors.count({ where });
        const pagination = resolvePagination({
            page: query.page,
            pageSize: query.pageSize,
            total,
        });

        const rows = await this.prisma.counselors.findMany({
            where,
            select: counselorListSelect,
            orderBy: this.buildListOrderBy(query),
            skip: pagination.skip,
            take: pagination.take,
        });

        return {
            counselors: rows.map(this.toCounselorDto),
            page: pagination.page,
            pageSize: pagination.pageSize,
            totalPages: pagination.totalPages,
            total,
        } satisfies ListCounselorsResult;
    }

    async getCounselor(counselorId: number): Promise<GetCounselorResult> {
        const row = await this.prisma.counselors.findFirst({
            where: {
                id: counselorId,
                review_status: counselors_review_status.APPROVED,
            },
            select: counselorDetailsSelect,
        });

        if (!row) {
            throw new NotFoundException(
                ERROR_MESSAGES.DB.NOT_FOUND('Counselor'),
            );
        }

        return { counselor: this.toCounselorDetailsDto(row) };
    }

    private buildListWhere(query: ListCounselorsQueryDto) {
        const where: Prisma.counselorsWhereInput = {
            review_status: counselors_review_status.APPROVED,
        };
        const and: Prisma.counselorsWhereInput[] = [];

        const search = query.q?.trim();
        if (search) {
            and.push({ OR: this.buildSearchOr(search) });
        }

        if (query.specialtyId !== undefined) {
            and.push({
                specialties: {
                    some: { specialty_id: query.specialtyId },
                },
            });
        }

        if (query.languageId !== undefined) {
            and.push({
                users: {
                    profile: {
                        languages: {
                            some: { language_id: query.languageId },
                        },
                    },
                },
            });
        }

        if (query.minPrice !== undefined || query.maxPrice !== undefined) {
            and.push({
                price: {
                    ...(query.minPrice !== undefined
                        ? { gte: query.minPrice }
                        : {}),
                    ...(query.maxPrice !== undefined
                        ? { lte: query.maxPrice }
                        : {}),
                },
            });
        }

        if (and.length > 0) {
            where.AND = and;
        }

        return where;
    }

    private buildSearchOr(search: string): Prisma.counselorsWhereInput[] {
        return [
            {
                users: {
                    first_name: {
                        contains: search,
                        mode: 'insensitive',
                    },
                },
            },
            {
                users: {
                    last_name: {
                        contains: search,
                        mode: 'insensitive',
                    },
                },
            },
            {
                specialties: {
                    some: {
                        specialty: {
                            name: {
                                contains: search,
                                mode: 'insensitive',
                            },
                        },
                    },
                },
            },
            {
                users: {
                    profile: {
                        languages: {
                            some: {
                                language: {
                                    name: {
                                        contains: search,
                                        mode: 'insensitive',
                                    },
                                },
                            },
                        },
                    },
                },
            },
        ];
    }

    private buildListOrderBy(
        query: ListCounselorsQueryDto,
    ): Prisma.counselorsOrderByWithRelationInput[] {
        const direction = query.sortOrder === SortOrder.DESC ? 'desc' : 'asc';

        switch (query.sortBy) {
            case CounselorSortBy.PRICE:
                return [{ price: direction }];
            case CounselorSortBy.EXP_YEARS:
                return [{ exp_years: direction }];
            case CounselorSortBy.NAME:
            default:
                return [
                    { users: { last_name: direction } },
                    { users: { first_name: direction } },
                ];
        }
    }

    private readonly toCounselorDto = (row: CounselorListRow): CounselorDto => {
        const profile = row.users.profile;

        return {
            counselorId: row.id,
            firstName: row.users.first_name,
            lastName: row.users.last_name,
            profilePictureId: row.users.documents[0]?.id ?? null,
            bio: profile?.bio ?? null,
            gender: profile?.gender ?? null,
            expYears: row.exp_years,
            price: row.price === null ? null : Number(row.price),
            specialties: row.specialties.map((s) => s.specialty.name),
            languages: profile?.languages.map((l) => l.language.name) ?? [],
            openSlotCount: row._count.slots,
        };
    };

    private readonly toCounselorDetailsDto = (
        row: CounselorDetailsRow,
    ): CounselorDetailsDto => ({
        ...this.toCounselorDto(row),
        title: row.professional_title,
        city:
            row.users.city?.trim().toLowerCase() === 'other'
                ? null
                : row.users.city,
    });
}
