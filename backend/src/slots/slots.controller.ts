import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseIntPipe,
    Post,
    Put,
    Query,
    Req,
} from '@nestjs/common';
import { SlotsService } from './slots.service.js';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { CreateSlotDto } from './dto/create-slot.dto.js';
import { UpdateSlotDto } from './dto/update-slot.dto.js';
import { StrictValidationPipe } from '../common/pipes/strict-validation.pipe.js';
import { EmptyBodyDto } from '../common/dto/empty.dto.js';
import type { Request } from 'express';
import { RequestUserObject } from '../auth/dto/auth.dto.js';

@RequiredUserTypes(UserType.COUNSELOR)
@Controller('slots')
export class SlotsController {
    constructor(private readonly slotsService: SlotsService) {}

    @Post()
    async createSlot(
        @Body(StrictValidationPipe) body: CreateSlotDto,
        @Req() req: Request & RequestUserObject,
    ) {
        const slot = await this.slotsService.createSlot(body, req.user.id);
        return { slot };
    }

    @Put()
    async updateSlot(
        @Body(StrictValidationPipe) body: UpdateSlotDto,
        @Req() req: Request & RequestUserObject,
    ) {
        const slot = await this.slotsService.updateSlot(body, req.user.id);
        return { slot };
    }

    @Delete(':slotId')
    async deleteSlot(
        @Param('slotId', ParseIntPipe) slotId: number,
        @Req() req: Request & RequestUserObject,
        @Body(StrictValidationPipe) _body: EmptyBodyDto,
    ) {
        const slot = await this.slotsService.deleteSlot(slotId, req.user.id);
        return { slot };
    }

    @Get('me')
    async getMySlots(@Req() req: Request & RequestUserObject) {
        const counselorSlots = await this.slotsService.getMySlots(req.user.id);
        return { counselorSlots };
    }

    @RequiredUserTypes()
    @Get()
    async getCounselorSlots(
        @Query('counselorId', ParseIntPipe) counselorId: number,
    ) {
        const counselorSlots =
            await this.slotsService.getCounselorSlots(counselorId);
        return { counselorSlots };
    }
}
