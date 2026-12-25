import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    InternalServerErrorException,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { appointment_state, slot_state } from '../generated/prisma/enums.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { AppointmentAccessUserType } from './enum/user-types.enum.js';
import { UserAppointment } from './interfaces/user-appointments.interface.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { GoogleMeetService } from './google-meet.service.js';
import { AppointmentsSchedule } from './appointments.schedule.js';
import { MailService } from '../mail/mail.service.js';
import { profilePictureSelect } from '../docuemnts/profile-picture.select.js';

@Injectable()
export class AppointmentsService {
    private readonly logger = new Logger(AppointmentsService.name);
    constructor(
        private readonly prisma: PrismaService,
        private readonly googleMeetService: GoogleMeetService,
        // private readonly appointmentsSchedule: AppointmentsSchedule,
        private readonly mailService: MailService,
    ) {}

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
        // await this.appointmentsSchedule.finalizeEndedAppointments();

        const appointments = await this.prisma.appointments.findMany({
            where: {
                AND: [
                    {
                        state: {
                            in: [
                                appointment_state.PENDING,
                                appointment_state.LIVE,
                            ],
                        },
                    },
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
                patients: {
                    select: {
                        preferences: {
                            orderBy: { created_at: 'desc' },
                            take: 1,
                            select: {
                                primary_concern: { select: { name: true } },
                            },
                        },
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
                                            select: {
                                                language: {
                                                    select: { name: true },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                counselors: {
                    select: {
                        professional_title: true,
                        exp_years: true,
                        price: true,
                        specialties: {
                            select: { specialty: { select: { name: true } } },
                        },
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
                                            select: {
                                                language: {
                                                    select: { name: true },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
            orderBy: { slots: { start_time: 'asc' } },
        });

        return appointments.map((appointment) => {
            const patientUser = appointment.patients.users;
            const counselorRow = appointment.counselors;
            const counselorUser = counselorRow.users;
            return new UserAppointment(
                appointment.id,
                appointment.slots.start_time,
                appointment.slots.end_time,
                appointment.counselor_id,
                appointment.patient_id,
                {
                    firstName: patientUser.first_name,
                    lastName: patientUser.last_name,
                    profilePictureId: patientUser.documents[0]?.id ?? null,
                    bio: patientUser.profile?.bio ?? null,
                    gender: patientUser.profile?.gender ?? null,
                    languages:
                        patientUser.profile?.languages.map(
                            (l) => l.language.name,
                        ) ?? [],
                    primaryConcern:
                        appointment.patients.preferences[0]?.primary_concern
                            .name ?? null,
                },
                {
                    firstName: counselorUser.first_name,
                    lastName: counselorUser.last_name,
                    profilePictureId: counselorUser.documents[0]?.id ?? null,
                    title: counselorRow.professional_title ?? null,
                    bio: counselorUser.profile?.bio ?? null,
                    gender: counselorUser.profile?.gender ?? null,
                    expYears: counselorRow.exp_years ?? null,
                    price:
                        counselorRow.price != null
                            ? Number(counselorRow.price)
                            : null,
                    specialties: counselorRow.specialties.map(
                        (s) => s.specialty.name,
                    ),
                    languages:
                        counselorUser.profile?.languages.map(
                            (l) => l.language.name,
                        ) ?? [],
                },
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

    async joinAppointment(appointmentId: number, userId: number) {
        const appointment = await this.prisma.appointments.findUnique({
            where: { id: appointmentId },
            select: {
                id: true,
                state: true,
                meet_link: true,
                slots: { select: { start_time: true, end_time: true } },
                patients: {
                    select: {
                        user_id: true,
                        users: {
                            select: {
                                email: true,
                                first_name: true,
                                last_name: true,
                            },
                        },
                    },
                },
                counselors: {
                    select: {
                        user_id: true,
                        users: {
                            select: {
                                email: true,
                                first_name: true,
                                last_name: true,
                            },
                        },
                    },
                },
            },
        });

        if (!appointment) {
            throw new NotFoundException(ERROR_MESSAGES.APPOINTMENT.NOT_FOUND);
        }
        const isParticipant =
            appointment.patients.user_id === userId ||
            appointment.counselors.user_id === userId;
        if (!isParticipant) {
            throw new ForbiddenException(ERROR_MESSAGES.CHAT.NOT_PARTICIPANT);
        }
        const now = new Date();
        const isWithingWindow =
            now >= appointment.slots.start_time &&
            now <= appointment.slots.end_time;
        const canJoin =
            appointment.state === appointment_state.LIVE ||
            appointment.state === appointment_state.PENDING;
        if (!isWithingWindow || !canJoin) {
            // Disabled while appointment finalization is paused so ended sessions remain viewable.
            // if (now > appointment.slots.end_time && canJoin) {
            //     await this.prisma.appointments.updateMany({
            //         where: { id: appointmentId, state: appointment.state },
            //         data: {
            //             state:
            //                 appointment.state === appointment_state.LIVE
            //                     ? appointment_state.COMPLETED
            //                     : appointment_state.NO_SHOW,
            //         },
            //     });
            // }
            throw new ForbiddenException(ERROR_MESSAGES.CHAT.SESSION_NOT_LIVE);
        }
        if (appointment.meet_link) {
            if (appointment.state === appointment_state.PENDING) {
                await this.prisma.appointments.updateMany({
                    where: {
                        id: appointmentId,
                        state: appointment_state.PENDING,
                    },
                    data: { state: appointment_state.LIVE },
                });
            }
            return { meetLink: appointment.meet_link, created: false };
        }
        const generatedLink = await this.googleMeetService.createMeetLink();
        const { count } = await this.prisma.appointments.updateMany({
            where: {
                id: appointmentId,
                meet_link: null,
                state: {
                    in: [appointment_state.PENDING, appointment_state.LIVE],
                },
            },
            data: {
                meet_link: generatedLink,
                state: appointment_state.LIVE,
            },
        });
        if (count === 0) {
            const latest = await this.prisma.appointments.findUnique({
                where: { id: appointmentId },
                select: { meet_link: true },
            });
            return {
                meetLink: latest?.meet_link ?? generatedLink,
                created: false,
            };
        }
        const patientUser = appointment.patients.users;
        const counselorUser = appointment.counselors.users;
        const patientName =
            `${patientUser.first_name} ${patientUser.last_name}`.trim();
        const counselorName =
            `${counselorUser.first_name} ${counselorUser.last_name}`.trim();

        const results = await Promise.allSettled([
            this.mailService.sendAppointmentStartedEmail({
                to: patientUser.email,
                recipientName: patientName,
                otherPartyName: counselorName,
                startTime: appointment.slots.start_time,
                endTime: appointment.slots.end_time,
                appointmentId,
            }),
            this.mailService.sendAppointmentStartedEmail({
                to: counselorUser.email,
                recipientName: counselorName,
                otherPartyName: patientName,
                startTime: appointment.slots.start_time,
                endTime: appointment.slots.end_time,
                appointmentId,
            }),
        ]);
        results.forEach((result, index) => {
            if (result.status === 'rejected') {
                this.logger.error(
                    {
                        err: result.reason,
                        appointmentId,
                        recipientIndex: index,
                    },
                    'Failed to deliver appointment started mail',
                );
            }
        });
        return { meetLink: generatedLink, created: true };
    }
}
