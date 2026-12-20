import { Body, Controller, Get, Put, Req } from '@nestjs/common';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import { RequestUserObject } from '../auth/dto/auth.dto.js';
import { UserType } from '../auth/enums/user-type.enum.js';
import { TransformValidationPipe } from '../common/pipes/strict-validation.pipe.js';
import { UpsertPreferencesDto } from './dto/upsert-preferences.dto.js';
import { PatientsService } from './patients.service.js';

@RequiredUserTypes(UserType.PATIENT)
@Controller('patients')
export class PatientsController {
    constructor(private readonly patientsService: PatientsService) {}

    @Get('me/preferences')
    async getPreferences(@Req() req: Request & RequestUserObject) {
        return this.patientsService.getPreferences(Number(req.user.id));
    }

    @Put('me/preferences')
    async upsertPreferences(
        @Req() req: Request & RequestUserObject,
        @Body(TransformValidationPipe) body: UpsertPreferencesDto,
    ) {
        return this.patientsService.upsertPreferences(
            Number(req.user.id),
            body,
        );
    }
}
