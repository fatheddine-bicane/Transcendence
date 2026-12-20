import {
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Query,
    ValidationPipe,
} from '@nestjs/common';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import { UserType } from '../auth/enums/user-type.enum.js';
import { CounselorsService } from './counselors.service.js';
import { ListCounselorsQueryDto } from './dto/list-counselors-query.dto.js';

@RequiredUserTypes(UserType.PATIENT)
@Controller('counselors')
export class CounselorsController {
    constructor(private readonly counselorsService: CounselorsService) {}

    @Get()
    async getCounselors(
        @Query(
            new ValidationPipe({
                whitelist: true,
                forbidNonWhitelisted: true,
                transform: true,
            }),
        )
        query: ListCounselorsQueryDto,
    ) {
        return this.counselorsService.listCounselors(query);
    }

    @Get(':id')
    async getCounselor(@Param('id', ParseIntPipe) id: number) {
        return this.counselorsService.getCounselor(id);
    }
}
