import {
    BadRequestException,
    Controller,
    DefaultValuePipe,
    Get,
    Param,
    ParseBoolPipe,
    ParseIntPipe,
    Query,
    Req,
} from '@nestjs/common';
import { MatchingService } from './matching.service.js';
import {
    Public,
    RequiredUserTypes,
} from '../auth/decorators/auth.decorator.js';
import { UserType } from '../auth/enums/user-type.enum.js';
import { RequestUserObject } from '../auth/dto/auth.dto.js';

@RequiredUserTypes(UserType.PATIENT)
@Controller('matching')
export class MatchingController {
    constructor(private readonly matchingService: MatchingService) {}

    @Get('suggestions')
    async getSuggestions(
        @Req() req: Request & RequestUserObject,
        @Query('limit', new DefaultValuePipe(5), ParseIntPipe) limit: number,
        @Query('strictConcern', new ParseBoolPipe({ optional: true }))
        strictConcern = false,
    ) {
        if (limit < 1 || limit > 20) {
            throw new BadRequestException('Limit must be between 1 and 20');
        }
        const userId = Number(req.user.id);
        return this.matchingService.getSuggestedCounselors(
            userId,
            limit,
            strictConcern,
        );
    }
}
