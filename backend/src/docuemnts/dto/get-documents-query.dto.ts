import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Min, ValidateIf } from 'class-validator';
import { DocumentFilterType } from '../constants/documents.constants.js';

export class GetDocumentsQueryDto {
    @IsEnum(DocumentFilterType)
    docType: DocumentFilterType;

    @ValidateIf(
        (dto: GetDocumentsQueryDto) =>
            dto.docType === DocumentFilterType.THERAPY_WORKSPACE ||
            dto.appointmentId !== undefined,
    )
    @Type(() => Number)
    @IsInt()
    @Min(1)
    appointmentId?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    skip?: number;
}

