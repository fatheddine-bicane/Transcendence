import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CatalogItemDto } from './catalog.types.js';

@Injectable()
export class CatalogService {
    constructor(private readonly prisma: PrismaService) {}

    async listSpecialties(): Promise<CatalogItemDto[]> {
        const rows = await this.prisma.specialties.findMany({
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
        });

        return rows.map((row) => ({
            id: row.id,
            name: row.name,
        }));
    }

    async listLanguages(): Promise<CatalogItemDto[]> {
        const rows = await this.prisma.languages.findMany({
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
        });

        return rows.map((row) => ({
            id: row.id,
            name: row.name,
        }));
    }
}
