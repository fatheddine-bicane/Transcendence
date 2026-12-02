import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CounselorsService {
    constructor(private prisma: PrismaService) {}
    async findAll() {
        const counselors = await this.prisma.counselors.findMany({
            include: {
                users: true,
            },
        });
        return counselors.map((counselor) => ({
            counselorId: counselor.id,
            firstName: counselor.users.first_name,
            lastName: counselor.users.last_name,
            email: counselor.users.email,
        }));
    }
}
