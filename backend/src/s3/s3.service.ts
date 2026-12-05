import {
    S3Client,
} from '@aws-sdk/client-s3';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
@Injectable()
export class S3Service {
    private readonly s3Client: S3Client;
    private readonly bucketName: string;

    constructor(private readonly config: ConfigService) {
        this.bucketName = this.config.getOrThrow('AWS_BUCKET_NAME');

        this.s3Client = new S3Client({
            region: this.config.getOrThrow('AWS_S3_REGION'),
            credentials: {
                accessKeyId: this.config.getOrThrow('AWS_ACCESS_KEY_ID'),
                secretAccessKey: this.config.getOrThrow(
                    'AWS_SECRET_ACCESS_KEY',
                ),
            },
        });
    }
}
