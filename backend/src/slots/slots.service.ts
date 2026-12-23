import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { CreateSlotDto } from './dto/create-slot.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { UpdateSlotDto } from './dto/update-slot.dto.js';
import { slot_state } from '../generated/prisma/enums.js';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class SlotsService {
    constructor(private readonly prisma: PrismaService) {}

    // WARNING: adapt the problem+json error format

    async createSlot(body: CreateSlotDto, userId: number) {
        this.validateSlotTimes(body.startTime, body.endTime);

        return await this.prisma.$transaction(async (tx) => {
            if (
                await this.doesSlotCollied(
                    tx,
                    body.startTime,
                    body.endTime,
                    userId,
                )
            ) {
                throw new ConflictException(ERROR_MESSAGES.SLOT.TIME_CONFLICT);
            }

            try {
                const slot = await tx.slots.create({
                    data: {
                        start_time: body.startTime,
                        end_time: body.endTime,
                        counselors: {
                            connect: { user_id: userId },
                        },
                    },
                    omit: {
                        counselor_id: true,
                        slot_state: true,
                    },
                });

                return {
                    slotId: slot.id,
                    startTime: slot.start_time,
                    endTime: slot.end_time,
                };
            } catch (error) {
                // ERROR_LOG
                console.error('[SlotsService -> createSlot]: ', error);

                // foreign key dosent exists
                if (
                    error instanceof PrismaClientKnownRequestError &&
                    (error.code == 'P2003' || error.code == 'P2025')
                ) {
                    throw new BadRequestException(
                        ERROR_MESSAGES.DB.FOREIGN_KEY_FAILED,
                    );
                }
                throw new InternalServerErrorException(
                    ERROR_MESSAGES.DB.UNEXPECTED,
                );
            }
        });
    }

    async updateSlot(body: UpdateSlotDto, userId: number) {
        this.validateSlotTimes(body.startTime, body.endTime);

        return await this.prisma.$transaction(async (tx) => {
            await this.assertModifiableSlot(tx, body.slotId, userId);

            if (
                await this.doesSlotCollied(
                    tx,
                    body.startTime,
                    body.endTime,
                    userId,
                    body.slotId,
                )
            ) {
                throw new ConflictException(ERROR_MESSAGES.SLOT.TIME_CONFLICT);
            }

            try {
                const slot = await tx.slots.update({
                    where: { id: body.slotId },
                    data: {
                        start_time: new Date(body.startTime),
                        end_time: new Date(body.endTime),
                    },
                    omit: {
                        counselor_id: true,
                        slot_state: true,
                    },
                });

                return {
                    slotId: slot.id,
                    startTime: slot.start_time,
                    endTime: slot.end_time,
                };
            } catch (error) {
                // ERROR_LOG
                console.error('[SlotsService -> updateSlot]: ', error);

                // trying to update a non existing record
                if (
                    error instanceof PrismaClientKnownRequestError &&
                    error.code.toUpperCase() === 'P2025'
                ) {
                    throw new NotFoundException(ERROR_MESSAGES.DB.NOT_FOUND());
                }
                throw new InternalServerErrorException(
                    ERROR_MESSAGES.DB.UNEXPECTED,
                );
            }
        });
    }

    // INFO: this endpoint does not actually delete the slot record
    // it marks it canceld for later data collecting
    async deleteSlot(id: number, userId: number) {
        return await this.prisma.$transaction(async (tx) => {
            await this.assertModifiableSlot(tx, id, userId);

            try {
                const slot = await tx.slots.update({
                    where: { id },
                    data: { slot_state: slot_state.CANCELED },
                    select: { id: true },
                });

                return { slotId: slot.id };
            } catch (error) {
                // ERROR_LOG
                console.error('[SlotsService -> deleteSlot]: ', error);

                // trying to delete a non existing record
                if (
                    error instanceof PrismaClientKnownRequestError &&
                    error.code.toUpperCase() === 'P2025'
                ) {
                    throw new NotFoundException(ERROR_MESSAGES.DB.NOT_FOUND());
                }
                throw new InternalServerErrorException(
                    ERROR_MESSAGES.DB.UNEXPECTED,
                );
            }
        });
    }

    /** Ensures the slot exists, belongs to the requesting user, and is not canceled. */
    private async assertModifiableSlot(
        tx: Prisma.TransactionClient,
        slotId: number,
        userId: number,
    ): Promise<void> {
        const existingSlot = await tx.slots.findUnique({
            where: { id: slotId },
            select: {
                id: true,
                slot_state: true,
                counselors: { select: { user_id: true } },
            },
        });

        if (!existingSlot) {
            throw new NotFoundException(ERROR_MESSAGES.DB.NOT_FOUND());
        }

        if (existingSlot.counselors.user_id !== userId) {
            throw new ForbiddenException();
        }

        if (existingSlot.slot_state === slot_state.CANCELED) {
            throw new ConflictException(ERROR_MESSAGES.SLOT.ALREADY_CANCELED);
        }
    }

    async getCounselorSlots(counselorId: number) {
        const slots = await this.prisma.slots.findMany({
            where: {
                AND: [
                    { counselor_id: counselorId },
                    { slot_state: slot_state.LIVE },
                ],
            },
            select: {
                id: true,
                start_time: true,
                end_time: true,
            },
            orderBy: { start_time: 'asc' },
        });

        return slots.map((slot) => {
            return {
                slotId: slot.id,
                startTime: slot.start_time,
                endTime: slot.end_time,
            };
        });
    }

    async getMySlots(userId: number) {
        const counselor = await this.prisma.counselors.findUnique({
            where: { user_id: userId },
            select: { id: true },
        });

        if (!counselor) {
            throw new NotFoundException(
                ERROR_MESSAGES.DB.NOT_FOUND('Counselor'),
            );
        }

        return this.getCounselorSlots(counselor.id);
    }

    private validateSlotTimes(startTime: string, endTime: string): void {
        if (!this.isSlotStartTimeValid(startTime)) {
            throw new ConflictException(ERROR_MESSAGES.SLOT.INVALID_START_TIME);
        }
        if (!this.isSlotDurationtValid(startTime, endTime)) {
            throw new ConflictException(ERROR_MESSAGES.SLOT.INVALID_DURATION);
        }
    }

    private isSlotStartTimeValid(reqStartTime: string): boolean {
        return true;
        const startTime = Date.parse(reqStartTime);
        const minLeadTime = 1000 * 60 * 30; // 30 minutes in milliseconds

        return startTime >= Date.now() + minLeadTime;
    }

    private isSlotDurationtValid(reqStartTime: string, reqEndTime: string) {
        const startTime = Date.parse(reqStartTime);
        const endTime = Date.parse(reqEndTime);
        const minAllowedTime = 1000 * 60 * 60; // one hour in milliseconds

        return startTime + minAllowedTime <= endTime;
    }

    private async doesSlotCollied(
        tx: Prisma.TransactionClient,
        startTime: string,
        endTime: string,
        userId: number,
        excludeSlotId?: number,
    ): Promise<boolean> {
        const slot = await tx.slots.findFirst({
            where: {
                AND: [
                    { counselors: { user_id: userId } },

                    // collision is checked before the new time interval is updated
                    // this excludes the self slot from sabotaging itself
                    ...(excludeSlotId !== undefined
                        ? [{ id: { not: excludeSlotId } }]
                        : []),

                    // excluding the non live slots
                    { slot_state: { equals: slot_state.LIVE } },

                    // standard overlaping condition check
                    {
                        AND: [
                            { start_time: { lt: endTime } },
                            { end_time: { gt: startTime } },
                        ],
                    },
                ],
            },
            select: { id: true },
        });

        if (!slot) return false;
        return true;
    }
}
