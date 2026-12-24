import { Body, Controller, Get, Patch, Post, Req } from '@nestjs/common';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import type { RequestUserObject } from '../auth/dto/auth.dto.js';
import { TransformValidationPipe } from '../common/pipes/strict-validation.pipe.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { ProfileFieldsDto } from './dto/profile-fields.dto.js';
import { ProfilesService } from './profiles.service.js';

@RequiredUserTypes(UserType.PATIENT, UserType.COUNSELOR, UserType.INTERNAL)
@Controller('profiles/me')
export class ProfilesController {
    constructor(private readonly profiles: ProfilesService) {}

    @Get()
    async getProfile(@Req() req: RequestUserObject) {
        const profile = await this.profiles.getProfile(req.user.id);
        return { profile };
    }

    @Post()
    async createProfile(
        @Req() req: RequestUserObject,
        @Body(TransformValidationPipe) body: ProfileFieldsDto,
    ) {
        const profile = await this.profiles.saveProfile(
            req.user,
            body,
            'create',
        );
        return { profile };
    }

    @Patch()
    async updateProfile(
        @Req() req: RequestUserObject,
        @Body(TransformValidationPipe) body: ProfileFieldsDto,
    ) {
        const profile = await this.profiles.saveProfile(
            req.user,
            body,
            'update',
        );
        return { profile };
    }
}
