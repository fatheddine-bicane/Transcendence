import { Controller, Get, UseGuards } from '@nestjs/common';
import { CounselorsService } from './counselors.service.js';
import {
    Public,
    RequiredUserTypes,
} from '../auth/decorators/auth.decorator.js';
import { UserType } from '../auth/enums/user-type.enum.js';

@RequiredUserTypes(UserType.PATIENT)
@Public()
@Controller('counselors')
export class CounselorsController {
    constructor(private readonly counselorsService: CounselorsService) {}
    @Get()
    async getCounselors() {
        return this.counselorsService.findAll();
    }
}
