import { Controller, Get } from '@nestjs/common';
import {
    Public,
    RequiredUserTypes,
} from '../auth/decorators/auth.decorator.js';

@Controller('health')
export class HealthController {
    @Get()
    @Public()
    @RequiredUserTypes()
    getHealth() {
        return { status: 'ok' };
    }
}
