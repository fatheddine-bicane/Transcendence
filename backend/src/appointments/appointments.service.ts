import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { appointment_state, slot_state } from '../generated/prisma/enums.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { AppointmentAccessUserType } from './enum/user-types.enum.js';
import { UserAppointment } from './interfaces/user-appointments.interface.js';
import { UserType } from '../users/enums/user-type.enum.js';

@Injectable()
export class AppointmentsService {
    constructor(private readonly prisma: PrismaService) {}

    async createAppointment(slotId: number, userId: number) {
        const appointment = await this.prisma.$transaction(async (tx) => {
            const slot = await tx.slots.findUnique({
                where: { id: slotId },
                select: {
                    id: true,
                    counselors: { select: { id: true } },
                },
            });

            if (!slot) {
                throw new NotFoundException(ERROR_MESSAGES.SLOT.NOT_FOUND);
            }

            // Atomic compare-and-swap: transitions LIVE -> BOOKED only if still LIVE
            const { count } = await tx.slots.updateMany({
                where: {
                    id: slotId,
                    slot_state: slot_state.LIVE,
                },
                data: { slot_state: slot_state.BOOKED },
            });

            if (count === 0) {
                throw new ConflictException(ERROR_MESSAGES.SLOT.NOT_AVAILABLE);
            }

            try {
                const appointment = await tx.appointments.create({
                    data: {
                        slots: {
                            connect: {
                                id: slotId,
                            },
                        },
                        counselors: {
                            connect: {
                                id: slot.counselors.id,
                            },
                        },
                        patients: {
                            connect: {
                                user_id: userId,
                            },
                        },
                    },
                    select: { id: true },
                });

                return appointment;
            } catch (error) {
                // ERROR_LOG
                console.error(
                    '[AppointmentsService -> createAppointment]: ',
                    error,
                );

                if (
                    error instanceof PrismaClientKnownRequestError &&
                    error.code == 'P2003'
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

        return { appointmentId: appointment.id };
    }

    async deleteAppointment(
        appointmentId: number,
        userId: number,
        cancelingReason?: string,
    ) {
        return await this.prisma.$transaction(async (tx) => {
            const appointment = await tx.appointments.findUnique({
                where: { id: appointmentId },
                select: {
                    id: true,
                    state: true,
                    slot_id: true,
                    counselors: { select: { user_id: true } },
                    patients: { select: { user_id: true } },
                    slots: { select: { slot_state: true } },
                },
            });

            if (!appointment) {
                throw new NotFoundException(
                    ERROR_MESSAGES.APPOINTMENT.NOT_FOUND,
                );
            }

            if (
                appointment.counselors.user_id !== userId &&
                appointment.patients.user_id !== userId
            ) {
                throw new ForbiddenException();
            }

            if (appointment.state === appointment_state.CANCELED) {
                throw new ConflictException(
                    ERROR_MESSAGES.APPOINTMENT.ALREADY_CANCELED,
                );
            }

            try {
                const updatedAppointment = await tx.appointments.update({
                    where: { id: appointmentId },
                    data: {
                        state: appointment_state.CANCELED,
                        ...(cancelingReason && {
                            canceling_reason: cancelingReason,
                        }),
                    },
                    select: { id: true },
                });

                if (appointment.slots.slot_state === slot_state.BOOKED) {
                    await tx.slots.update({
                        where: { id: appointment.slot_id },
                        data: { slot_state: slot_state.LIVE },
                    });
                }

                return { appointmentId: updatedAppointment.id };
            } catch (error) {
                // ERROR_LOG
                console.error(
                    '[AppointmentsService -> deleteAppointment]: ',
                    error,
                );

                // trying to delete a non existing record
                if (
                    error instanceof PrismaClientKnownRequestError &&
                    error.code.toUpperCase() === 'P2025'
                ) {
                    throw new NotFoundException(
                        ERROR_MESSAGES.APPOINTMENT.NOT_FOUND,
                    );
                }
                throw new InternalServerErrorException(
                    ERROR_MESSAGES.DB.UNEXPECTED,
                );
            }
        });
    }

    async getUserAppointments(
        userType: AppointmentAccessUserType,
        userId: number,
    ): Promise<UserAppointment[]> {
        const appointments = await this.prisma.appointments.findMany({
            where: {
                AND: [
                    { state: appointment_state.PENDING },
                    {
                        ...((userType ==
                            AppointmentAccessUserType.COUNSELOR && {
                            counselor_id: userId,
                        }) ||
                            (userType == AppointmentAccessUserType.PATIENT && {
                                patient_id: userId,
                            })),
                    },
                ],
            },
            select: {
                id: true,
                counselor_id: true,
                patient_id: true,
                slots: { select: { start_time: true, end_time: true } },
            },
            orderBy: { slots: { start_time: 'asc' } },
        });

        return appointments.map((appointment) => {
            return new UserAppointment(
                appointment.id,
                appointment.slots.start_time,
                appointment.slots.end_time,
                appointment.counselor_id,
                appointment.patient_id,
            );
        });
    }

    async getMyAppointments(userId: number, userType: UserType) {
        if (userType === UserType.COUNSELOR) {
            const counselor = await this.prisma.counselors.findUnique({
                where: { user_id: userId },
                select: { id: true },
            });

            if (!counselor) {
                throw new NotFoundException(
                    ERROR_MESSAGES.DB.NOT_FOUND('Counselor'),
                );
            }

            return this.getUserAppointments(
                AppointmentAccessUserType.COUNSELOR,
                counselor.id,
            );
        }

        if (userType === UserType.PATIENT) {
            const patient = await this.prisma.patients.findUnique({
                where: { user_id: userId },
                select: { id: true },
            });

            if (!patient) {
                throw new NotFoundException(
                    ERROR_MESSAGES.DB.NOT_FOUND('Patient'),
                );
            }

            return this.getUserAppointments(
                AppointmentAccessUserType.PATIENT,
                patient.id,
            );
        }

        throw new ForbiddenException();
    }
}
