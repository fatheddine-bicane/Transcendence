import { Controller, Get } from '@nestjs/common';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import { UserType } from '../auth/enums/user-type.enum.js';
import { CatalogService } from './catalog.service.js';

@RequiredUserTypes(UserType.COUNSELOR, UserType.PATIENT)
@Controller('catalog')
export class CatalogController {
    constructor(private readonly catalogService: CatalogService) {}

    @Get('specialties')
    async listSpecialties() {
        const specialties = await this.catalogService.listSpecialties();
        return { specialties };
    }

    @Get('languages')
    async listLanguages() {
        const languages = await this.catalogService.listLanguages();
        return { languages };
    }
}
