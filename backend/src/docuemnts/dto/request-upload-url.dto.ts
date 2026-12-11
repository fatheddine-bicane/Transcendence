import {
    IsEnum,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
    ValidateIf,
} from 'class-validator';
import { document_type } from '../../generated/prisma/enums.js';
import {
    ALLOWED_DOCUMENT_MIME_TYPES,
    MAX_DOCUMENT_SIZE_BYTES,
} from '../constants/documents.constants.js';

export class RequestUploadUrlDto {
    @IsEnum(document_type)
    documentType: document_type;

    @ValidateIf(
        (dto: RequestUploadUrlDto) =>
            dto.documentType === document_type.THERAPY_WORKSPACE ||
            dto.name !== undefined,
    )
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    name?: string;

    @IsOptional()
    @IsInt()
    @Min(1)
    appointmentId?: number;

    @IsString()
    @IsNotEmpty()
    @IsIn(Object.keys(ALLOWED_DOCUMENT_MIME_TYPES))
    fileType: string;

    @IsInt()
    @Min(1)
    @Max(MAX_DOCUMENT_SIZE_BYTES - 1)
    fileSize: number;
}
