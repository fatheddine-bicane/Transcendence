import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseEnumPipe,
    ParseIntPipe,
    Post,
    Query,
    Req,
} from '@nestjs/common';
import { AppointmentsService } from './appointments.service.js';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { StrictValidationPipe } from '../common/pipes/strict-validation.pipe.js';
import { CreateAppointmentDto } from './dto/create-appointments.dto.js';
import { DeleteAppointmentDto } from './dto/delete-appointment.dto.js';
import { EmptyBodyDto } from '../common/dto/empty.dto.js';
import { AppointmentAccessUserType } from './enum/user-types.enum.js';
import { Request } from 'express';
import { RequestUserObject } from '../auth/dto/auth.dto.js';

@RequiredUserTypes(UserType.COUNSELOR, UserType.PATIENT)
@Controller('appointments')
export class AppointmentsController {
    constructor(private readonly appointmentsService: AppointmentsService) {}

    @RequiredUserTypes(UserType.PATIENT)
    @Post()
    async createAppointment(
        @Body(StrictValidationPipe) body: CreateAppointmentDto,
        @Req() req: Request & RequestUserObject,
    ) {
        const appointement = await this.appointmentsService.createAppointment(
            body.slotId,
            req.user.id,
        );

        return { appointement };
    }

    @Get('me')
    async getMyAppointments(@Req() req: Request & RequestUserObject) {
        const userAppointments =
            await this.appointmentsService.getMyAppointments(
                req.user.id,
                req.user.userType,
            );

        return { userAppointments };
    }

    @Delete(':appointmentId')
    async deleteAppointment(
        @Param('appointmentId', ParseIntPipe) appointmentId: number,
        @Req() req: Request & RequestUserObject,
        @Body(StrictValidationPipe) body?: DeleteAppointmentDto,
    ) {
        const appointement = await this.appointmentsService.deleteAppointment(
            appointmentId,
            req.user.id,
            body?.cancelingReason,
        );

        return { appointement };
    }

    @Get()
    async getUserAppointments(
        @Query('userType', new ParseEnumPipe(AppointmentAccessUserType))
        userType: AppointmentAccessUserType,
        @Query('userId', ParseIntPipe) userId: number,
        @Body(StrictValidationPipe) _body: EmptyBodyDto,
    ) {
        const userAppointments =
            await this.appointmentsService.getUserAppointments(
                userType,
                userId,
            );

        return { userAppointments };
    }
    @Post(':appointmentId/join')
    async joinAppointment(
        @Param('appointmentId', ParseIntPipe) appointmentId: number,
        @Req() req: Request & RequestUserObject,
    ) {
        return this.appointmentsService.joinAppointment(
            appointmentId,
            req.user.id,
        );
    }
}
